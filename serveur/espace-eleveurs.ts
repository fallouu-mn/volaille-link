import type { FastifyPluginAsync } from 'fastify';
import { normaliserNumero } from '../partage/metier.ts';
import type { Eleveur, SaisieEleveur, TypePoulet } from '../partage/modeles.ts';
import { noter } from './actions.ts';
import { transaction, type Base } from './base.ts';
import { parId, Refus, type ParId } from './refus.ts';

// « Poulets » : ce qui est disponible maintenant, sans les arrivages.
const LISTE = `SELECT e.id, e.nom, e.telephone, e.adresse, e.zone, e.notes, e.actif, e.exemple,
  coalesce((SELECT sum(o.stock) FROM offre o WHERE o.eleveur_id = e.id AND o.disponible_le IS NULL AND o.retire_le IS NULL), 0)::int AS poulets FROM eleveur e`;

const texte = (max: number) => ({ type: ['string', 'null'], maxLength: max });
const corps = { type: 'object', additionalProperties: false, required: ['nom', 'zone'], properties: {
  nom: { type: 'string', maxLength: 120, pattern: '\\S' }, zone: { type: 'string', maxLength: 80, pattern: '\\S' },
  telephone: texte(30), adresse: texte(255), notes: texte(2000), actif: { type: 'boolean' } } };

const valeurs = (s: SaisieEleveur): unknown[] => {
  const telephone = s.telephone?.trim() ? normaliserNumero(s.telephone) : null;
  if (s.telephone?.trim() && !telephone) throw new Refus(400, 'Ce numéro n’est pas un mobile sénégalais. Exemple : 77 000 00 00.');
  return [s.nom.trim(), telephone, s.adresse?.trim() || null, s.zone.trim(), s.notes?.trim() || null, s.actif ?? true];
};

export const routesEleveurs: FastifyPluginAsync<{ base: Base }> = async (app, { base }) => {
  app.get('/eleveurs', async () => (await base.query<Eleveur>(`${LISTE} WHERE e.retire_le IS NULL ORDER BY e.actif DESC, lower(e.nom), e.id`)).rows);

  app.post<{ Body: SaisieEleveur }>('/eleveurs', { schema: { body: corps } }, async (req, rep) => {
    const v = valeurs(req.body);
    return rep.code(201).send(await transaction(base, async (c) => {
      const id = (await c.query<{ id: number }>('INSERT INTO eleveur (nom, telephone, adresse, zone, notes, actif) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id', v)).rows[0]!.id;
      return { id, action: await noter(c, 'AJOUT_ELEVEUR', id) };
    }));
  });

  app.put<ParId & { Body: SaisieEleveur }>('/eleveurs/:id', { schema: { params: parId, body: corps } }, async (req) => {
    const v = valeurs(req.body), id = Number(req.params.id);
    return transaction(base, async (c) => {
      const avant = (await c.query('SELECT to_jsonb(e) AS l FROM eleveur e WHERE id = $1 AND retire_le IS NULL FOR UPDATE', [id])).rows[0]?.l;
      if (!avant) throw new Refus(404, 'Cet éleveur n’existe plus.');
      const apres = (await c.query('UPDATE eleveur e SET nom = $1, telephone = $2, adresse = $3, zone = $4, notes = $5, actif = $6 WHERE id = $7 RETURNING to_jsonb(e) AS l', [...v, id])).rows[0].l;
      return { id, action: await noter(c, 'ELEVEUR', id, avant, apres) };
    });
  });

  app.get('/types', async () => (await base.query<TypePoulet>('SELECT id, nom_fr AS "nomFr", nom_wo AS "nomWo" FROM type_poulet WHERE retire_le IS NULL ORDER BY ordre, id')).rows);

  app.post<{ Body: { nomFr: string; nomWo?: string | null } }>('/types', { schema: { body: { type: 'object', additionalProperties: false, required: ['nomFr'],
    properties: { nomFr: { type: 'string', maxLength: 60, pattern: '\\S' }, nomWo: texte(60) } } } }, async (req, rep) => transaction(base, async (c) => {
    const nom = req.body.nomFr.trim().replace(/\s+/g, ' ');
    // Le même nom deux fois redonne le même type : un formulaire renvoyé ne crée pas de doublon.
    await c.query('SELECT pg_advisory_xact_lock(774837)');
    // Un type supprimé puis recréé revient, avec ses anciennes commandes.
    const connu = (await c.query<{ id: number }>('UPDATE type_poulet SET retire_le = NULL WHERE lower(nom_fr) = lower($1) RETURNING id', [nom])).rows[0];
    if (connu) return { id: connu.id, action: null };
    const id = (await c.query<{ id: number }>('INSERT INTO type_poulet (nom_fr, nom_wo, ordre) SELECT $1, $2, coalesce(max(ordre), 0) + 1 FROM type_poulet RETURNING id', [nom, req.body.nomWo?.trim() || null])).rows[0]!.id;
    void rep.code(201);
    return { id, action: await noter(c, 'AJOUT_TYPE', id) };
  }));
};

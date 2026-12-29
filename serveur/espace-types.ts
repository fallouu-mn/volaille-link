import type { FastifyPluginAsync } from 'fastify';
import type pg from 'pg';
import type { Fait, SaisieType, TypePoulet } from '../partage/modeles.ts';
import { noter } from './actions.ts';
import { unParUn, type Base } from './base.ts';
import { publier } from './fichiers.ts';
import { photoDuDossier, type Cloudinary } from './photos.ts';
import { parId, Refus, type ParId } from './refus.ts';

const texte = (max: number) => ({ type: ['string', 'null'], maxLength: max });
export const CORPS_TYPE = { type: 'object', additionalProperties: false, required: ['nomFr'], properties: { nomFr: { type: 'string', maxLength: 60, pattern: '\\S' }, nomWo: texte(60),
  descriptionFr: texte(200), descriptionWo: texte(200), photoUrl: texte(500), rare: { type: 'boolean' }, masque: { type: 'boolean' } } };
const net = (t: string | null | undefined): string | null => t?.trim().replace(/\s+/g, ' ') || null;
type Ligne = Record<string, unknown>;

const connu = async (c: pg.PoolClient, nom: string): Promise<{ id: number; retire: boolean } | undefined> => (await c.query<{ id: number; retire: boolean }>('SELECT id, retire_le IS NOT NULL AS retire FROM type_poulet WHERE lower(nom_fr) = lower($1)', [nom])).rows[0];

/** Le type de ce nom, créé s'il manque. `neuf` : il n'existait pas, « Annuler » peut donc l'enlever. La photo est déjà vérifiée. */
export async function trouverOuCreerType(c: pg.PoolClient, s: SaisieType): Promise<{ id: number; neuf: boolean }> {
  const nom = net(s.nomFr)!;
  // Le même nom deux fois redonne le même poulet : un formulaire renvoyé ne crée pas de doublon.
  const deja = await connu(c, nom);
  if (deja && !deja.retire) return { id: deja.id, neuf: false };
  if (s.photoUrl) await publier(c, s.photoUrl);
  const v = [nom, net(s.nomWo), net(s.descriptionFr), net(s.descriptionWo), s.photoUrl ?? null, s.rare ?? false, s.masque ?? false];
  // Supprimé puis recréé : il revient avec ses anciennes commandes, et ce que Babacar vient d'écrire.
  if (deja) { await c.query('UPDATE type_poulet SET retire_le = NULL, nom_fr = $1, nom_wo = $2, description_fr = $3, description_wo = $4, photo_url = $5, rare = $6, masque = $7 WHERE id = $8', [...v, deja.id]); return { id: deja.id, neuf: false }; }
  const id = (await c.query<{ id: number }>('INSERT INTO type_poulet (nom_fr, nom_wo, description_fr, description_wo, photo_url, rare, masque, ordre) SELECT $1, $2, $3, $4, $5, $6, $7, coalesce(max(ordre), 0) + 1 FROM type_poulet RETURNING id', v)).rows[0]!.id;
  return { id, neuf: true };
}

/** « Mes poulets » : les types que Babacar vend, leur nom, leur description, leur photo et leur ordre. */
export const routesTypes: FastifyPluginAsync<{ base: Base; cloudinary: Cloudinary | null }> = async (app, { base, cloudinary }) => {
  const verifierPhoto = (url: string | null | undefined): void => {
    if (url && !photoDuDossier(cloudinary, url)) throw new Refus(400, 'Cette photo ne vient pas de votre espace. Choisissez-la de nouveau.');
  };

  app.get('/types', async () => (await base.query<TypePoulet>(`SELECT id, nom_fr AS "nomFr", nom_wo AS "nomWo", description_fr AS "descriptionFr", description_wo AS "descriptionWo", photo_url AS "photoUrl", rare, masque
    FROM type_poulet WHERE retire_le IS NULL ORDER BY ordre, id`)).rows);

  app.post<{ Body: SaisieType }>('/types', { schema: { body: CORPS_TYPE } }, async (req, rep) => {
    verifierPhoto(req.body.photoUrl);
    return unParUn(base, async (c): Promise<Fait & { id: number }> => {
      const { id, neuf } = await trouverOuCreerType(c, req.body);
      if (neuf) void rep.code(201);
      return { id, action: neuf ? await noter(c, 'AJOUT_TYPE', id) : null };
    });
  });

  /** Ce qui n'est pas envoyé ne change pas. */
  app.patch<ParId & { Body: Partial<SaisieType> }>('/types/:id', { schema: { params: parId, body: { ...CORPS_TYPE, required: [], minProperties: 1 } } }, async (req): Promise<Fait> => {
    const s = req.body, id = Number(req.params.id);
    verifierPhoto(s.photoUrl);
    return unParUn(base, async (c) => {
      const lire = async () => (await c.query<{ l: Ligne }>('SELECT to_jsonb(t) AS l FROM type_poulet t WHERE id = $1 AND retire_le IS NULL FOR UPDATE', [id])).rows[0]?.l;
      const avant = await lire();
      if (!avant) throw new Refus(404, 'Ce poulet n’est plus dans votre liste.');
      const nom = s.nomFr === undefined ? String(avant.nom_fr) : net(s.nomFr)!, autre = await connu(c, nom);
      if (autre && autre.id !== id) throw new Refus(409, autre.retire ? 'Vous avez supprimé un poulet qui a ce nom. Choisissez un autre nom.' : 'Un autre poulet a déjà ce nom.');
      if (s.photoUrl && s.photoUrl !== avant.photo_url) await publier(c, s.photoUrl);
      const ou = (cle: keyof SaisieType, colonne: string) => (s[cle] === undefined ? avant[colonne] : typeof s[cle] === 'string' ? net(s[cle]) : s[cle]);
      await c.query('UPDATE type_poulet SET nom_fr = $2, nom_wo = $3, description_fr = $4, description_wo = $5, photo_url = $6, rare = $7, masque = $8 WHERE id = $1',
        [id, nom, ou('nomWo', 'nom_wo'), ou('descriptionFr', 'description_fr'), ou('descriptionWo', 'description_wo'), ou('photoUrl', 'photo_url'), ou('rare', 'rare'), ou('masque', 'masque')]);
      return { action: await noter(c, 'TYPE', id, avant, await lire()) };
    });
  });

  // L'ordre de la liste, pour Babacar et pour le client.
  app.post<{ Body: { ids: number[] } }>('/types/ranger', { schema: { body: { type: 'object', additionalProperties: false, required: ['ids'], properties: { ids: { type: 'array', maxItems: 500, uniqueItems: true, items: { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER } } } } } }, async (req): Promise<Fait> => {
    await unParUn(base, (c) => c.query('UPDATE type_poulet t SET ordre = x.rang FROM unnest($1::bigint[]) WITH ORDINALITY AS x(id, rang) WHERE t.id = x.id', [req.body.ids]));
    return { action: null };
  });
};

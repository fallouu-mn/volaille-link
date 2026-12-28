import type { FastifyPluginAsync } from 'fastify';
import { normaliserNumero } from '../partage/metier.ts';
import type { Moyen, Reglages, ReglagesEspace } from '../partage/modeles.ts';
import { MOYENS } from '../partage/textes.ts';
import { noter } from './actions.ts';
import type { Notifications } from './notifications.ts';
import { transaction, type Base } from './base.ts';
import { Refus } from './refus.ts';

export const enMoyens = (liste: string): Moyen[] => liste.split(',').map((m) => m.trim()).filter((m): m is Moyen => m in MOYENS);

const heure = (minimum: number, maximum: number) => ({ type: 'integer', minimum, maximum });
const corps = { type: 'object', additionalProperties: false, minProperties: 1, properties: {
  whatsapp: { type: 'string', maxLength: 30 }, heureDebut: heure(0, 23), heureFin: heure(1, 24), seuilAvance: { type: 'integer', minimum: 1, maximum: 100_000 },
  rappelA: { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' },
  moyensPaiement: { type: 'array', maxItems: 6, uniqueItems: true, items: { enum: Object.keys(MOYENS) } } } };

export const routesReglages: FastifyPluginAsync<{ base: Base; adresseSite: string | null; notifications: Notifications }> = async (app, { base, adresseSite, notifications }) => {
  app.get('/reglages', async (): Promise<ReglagesEspace> => {
    const { moyens, ...r } = (await base.query<Omit<Reglages, 'moyensPaiement'> & { moyens: string }>(
      'SELECT whatsapp, heure_debut AS "heureDebut", heure_fin AS "heureFin", seuil_avance AS "seuilAvance", moyens_paiement AS moyens, to_char(rappel_a, \'HH24:MI\') AS "rappelA" FROM reglage')).rows[0]!;
    return { ...r, moyensPaiement: enMoyens(moyens), adresseSite, cleNotifications: notifications.cle };
  });

  // Seulement ce qui change est envoyé. Une commande déjà reçue garde le seuil qu'elle avait.
  app.patch<{ Body: Partial<Reglages> }>('/reglages', { schema: { body: corps } }, async (req) => {
    const s = req.body;
    const whatsapp = s.whatsapp === undefined ? null : normaliserNumero(s.whatsapp);
    if (s.whatsapp !== undefined && !whatsapp) throw new Refus(400, 'Ce numéro n’est pas un mobile sénégalais. Exemple : 77 000 00 00.');
    if (s.moyensPaiement && !s.moyensPaiement.length) throw new Refus(400, 'Gardez au moins un moyen de paiement.');
    // Toujours le même ordre sur le site, quel que soit l'ordre des appuis.
    const moyens = s.moyensPaiement ? Object.keys(MOYENS).filter((m) => s.moyensPaiement!.includes(m as Moyen)).join(',') : null;
    return transaction(base, async (c) => {
      const avant = (await c.query('SELECT to_jsonb(r) AS l FROM reglage r FOR UPDATE')).rows[0].l;
      // La même heure des deux côtés veut dire « à toute heure ». L'espace demande avant de l'envoyer.
      if ((s.heureFin ?? avant.heure_fin) < (s.heureDebut ?? avant.heure_debut)) throw new Refus(400, 'L’heure de fin ne peut pas venir avant l’heure de début.');
      const apres = (await c.query(`UPDATE reglage r SET whatsapp = coalesce($1, whatsapp), heure_debut = coalesce($2, heure_debut), heure_fin = coalesce($3, heure_fin),
        seuil_avance = coalesce($4, seuil_avance), moyens_paiement = coalesce($5, moyens_paiement), rappel_a = coalesce($6, rappel_a) RETURNING to_jsonb(r) AS l`,
      [whatsapp, s.heureDebut ?? null, s.heureFin ?? null, s.seuilAvance ?? null, moyens, s.rappelA ?? null])).rows[0].l;
      return { action: JSON.stringify(avant) === JSON.stringify(apres) ? null : await noter(c, 'REGLAGE', 1, avant, apres) };
    });
  });
};

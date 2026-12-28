import type { FastifyPluginAsync } from 'fastify';
import { jourDakar } from '../partage/metier.ts';
import type { FeteEspace } from '../partage/modeles.ts';
import type { Base } from './base.ts';
import { changerReglage } from './espace-babacar.ts';
import { dateReelle } from './espace-offres.ts';
import { Refus } from './refus.ts';

const texte = (maxLength: number) => ({ type: ['string', 'null'], maxLength });
const date = { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' };
const corps = { type: 'object', additionalProperties: false, required: ['titreFr', 'titreWo', 'texteFr', 'texteWo', 'debut', 'fin'], properties: {
  titreFr: { type: 'string', maxLength: 80, pattern: '\\S' }, titreWo: texte(80), texteFr: texte(240), texteWo: texte(240), debut: date, fin: date } };
/** Une faute dans l'année laisserait la fête sur le site très longtemps. */
const JOURS_MAX = 92;
const propre = (t: string | null): string | null => t?.trim() || null;

/** La fête du moment. Le site la montre du premier au dernier jour choisi, puis l'enlève tout seul (voir public.ts). */
export const routesFete: FastifyPluginAsync<{ base: Base }> = async (app, { base }) => {
  app.get('/fete', async (): Promise<{ fete: FeteEspace | null }> => {
    const f = (await base.query<FeteEspace>(`SELECT fete_titre_fr AS "titreFr", fete_titre_wo AS "titreWo", fete_texte_fr AS "texteFr", fete_texte_wo AS "texteWo", fete_debut AS debut, fete_fin AS fin
      FROM reglage WHERE fete_titre_fr IS NOT NULL AND fete_debut IS NOT NULL AND fete_fin IS NOT NULL`)).rows[0];
    return { fete: f ?? null };
  });

  app.put<{ Body: FeteEspace }>('/fete', { schema: { body: corps } }, async (req) => {
    const f = req.body;
    dateReelle(f.debut); dateReelle(f.fin);
    if (f.fin < f.debut) throw new Refus(400, 'Le dernier jour doit venir après le premier.');
    if (f.fin < jourDakar()) throw new Refus(400, 'Le dernier jour est déjà passé.');
    if ((Date.parse(f.fin) - Date.parse(f.debut)) / 86_400_000 >= JOURS_MAX) throw new Refus(400, 'Trois mois au maximum. Vérifiez les dates.');
    return changerReglage(base, async () => ({ fete_titre_fr: f.titreFr.trim(), fete_titre_wo: propre(f.titreWo), fete_texte_fr: propre(f.texteFr), fete_texte_wo: propre(f.texteWo), fete_debut: f.debut, fete_fin: f.fin }));
  });

  app.delete('/fete', async () => changerReglage(base, async () => ({ fete_titre_fr: null, fete_titre_wo: null, fete_texte_fr: null, fete_texte_wo: null, fete_debut: null, fete_fin: null })));
};

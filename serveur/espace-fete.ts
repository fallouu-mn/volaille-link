import type { FastifyPluginAsync } from 'fastify';
import type pg from 'pg';
import { empeche, enCours, FETES, jourDeFete, modeleFete, nomFete } from '../partage/fetes.ts';
import { jourDakar, joursEntre, plusJours } from '../partage/metier.ts';
import type { ChangementFete, CodeFete, Fait, FeteEspace } from '../partage/modeles.ts';
import { noter } from './actions.ts';
import { unParUn, type Base } from './base.ts';
import { dateReelle } from './espace-offres.ts';
import { Refus } from './refus.ts';

const texte = (maxLength: number) => ({ type: ['string', 'null'], maxLength });
const CORPS = { type: 'object', additionalProperties: false, minProperties: 1, properties: { nomFr: texte(80), nomWo: texte(80), texteFr: texte(240), texteWo: texte(240),
  jour: { type: ['string', 'null'], pattern: '^\\d{4}-\\d{2}-\\d{2}$' }, confirmee: { type: 'boolean' }, rappelJours: { type: 'integer', minimum: 1, maximum: 90 } } };
const params = { type: 'object', required: ['code'], properties: { code: { enum: FETES.map((f) => f.code) } } };
/** Une faute dans l'année laisserait la fête sur le site très longtemps. */
const JOURS_MAX = 400;
/** « Plus tard » : on le lui redemande après ce nombre de jours. */
const PLUS_TARD = 3;
const net = (t: string | null | undefined): string | null => t?.trim().replace(/\s+/g, ' ') || null;

type Ligne = Record<string, unknown>;
type Lue = Omit<FeteEspace, 'active'> & { active: boolean; pasAvant: string | null };
export const LIRE = `SELECT id, code, nom_fr AS "nomFr", nom_wo AS "nomWo", texte_fr AS "texteFr", texte_wo AS "texteWo", jour, confirmee, rappel_jours AS "rappelJours", pas_avant AS "pasAvant", active FROM fete ORDER BY id`;
type AvecCode = { Params: { code: CodeFete } };

/** Les fêtes. C'est Babacar qui les active ; le lendemain de sa date, une fête quitte le site toute seule (voir public.ts). */
export const routesFete: FastifyPluginAsync<{ base: Base }> = async (app, { base }) => {
  app.get('/fetes', async (): Promise<FeteEspace[]> => {
    const aujourdhui = jourDakar();
    return (await base.query<Lue & { id: number }>(LIRE)).rows.map(({ id: _id, pasAvant: _p, ...f }) => ({ ...f, active: enCours(f, aujourdhui), jour: jourDeFete(f.code, f.jour, aujourdhui) }));
  });

  /** Tout passe par ici : les lignes d'avant et d'après sont gardées ensemble pour « Annuler ». */
  const changer = (code: CodeFete, faire: (c: pg.PoolClient, f: Lue & { id: number }, toutes: (Lue & { id: number })[], aujourdhui: string) => Promise<void>): Promise<Fait> => unParUn(base, async (c) => {
    const photo = async () => (await c.query<{ l: Ligne }>('SELECT to_jsonb(f) AS l FROM fete f ORDER BY id FOR UPDATE')).rows.map((r) => r.l);
    const avant = await photo(), toutes = (await c.query<Lue & { id: number }>(LIRE)).rows, f = toutes.find((x) => x.code === code)!;
    await faire(c, f, toutes, jourDakar());
    const apres = await photo(), change = avant.flatMap((l, i) => (JSON.stringify(l) === JSON.stringify(apres[i]) ? [] : [i]));
    return { action: change.length ? await noter(c, 'FETE', f.id, { fetes: change.map((i) => avant[i]) }, { fetes: change.map((i) => apres[i]) }) : null };
  });

  app.patch<AvecCode & { Body: ChangementFete }>('/fetes/:code', { schema: { params, body: CORPS } }, async (req) => changer(req.params.code, async (c, f, _toutes, aujourdhui) => {
    const s = req.body, m = modeleFete(f.code), voici = <C extends keyof ChangementFete>(cle: C) => s[cle] !== undefined;
    if ((voici('nomFr') || voici('nomWo')) && f.code !== 'AUTRE') throw new Refus(400, 'Le nom de cette fête ne change pas.');
    if (voici('confirmee') && !m.lune) throw new Refus(400, 'Cette fête n’a pas de date à confirmer.');
    if (voici('jour')) {
      if (f.code === 'FIN_ANNEE' || f.code === 'ANNIVERSAIRE') throw new Refus(400, 'Cette fête n’a pas de date à choisir.');
      if (s.jour) {
        dateReelle(s.jour);
        if (s.jour < aujourdhui) throw new Refus(400, 'Cette date est déjà passée.');
        if (joursEntre(aujourdhui, s.jour) > JOURS_MAX) throw new Refus(400, 'Cette date est trop loin. Vérifiez l’année.');
      } else if (f.code !== 'AUTRE') throw new Refus(400, 'Mettez la date de la fête.');
    }
    const nomFr = voici('nomFr') ? net(s.nomFr) : f.nomFr;
    if (f.code === 'AUTRE' && !nomFr && enCours(f, aujourdhui)) throw new Refus(409, 'Cette fête est sur le site. Arrêtez-la avant d’enlever son nom.');
    const jour = voici('jour') ? s.jour ?? null : f.jour, nouvelle = jour !== f.jour;
    // Une autre date n'est plus confirmée, et le rappel recommence. Une fête arrêtée seule à sa date ne revient pas avec la date suivante.
    await c.query('UPDATE fete SET nom_fr = $2, nom_wo = $3, texte_fr = $4, texte_wo = $5, jour = $6, confirmee = $7, rappel_jours = $8, pas_avant = CASE WHEN $9 THEN NULL ELSE pas_avant END, active = $10 WHERE id = $1',
      [f.id, nomFr, voici('nomWo') ? net(s.nomWo) : f.nomWo, voici('texteFr') ? net(s.texteFr) : f.texteFr, voici('texteWo') ? net(s.texteWo) : f.texteWo, jour, s.confirmee ?? (nouvelle ? false : f.confirmee), s.rappelJours ?? f.rappelJours, nouvelle, enCours(f, aujourdhui)]);
  }));

  // `remplace` : la fête que Babacar a accepté d'arrêter. Si une autre est active, on le prévient au lieu de l'arrêter sans le dire.
  app.post<AvecCode & { Body: { remplace: CodeFete | null } }>('/fetes/:code/activer', { schema: { params, body: { type: 'object', additionalProperties: false, required: ['remplace'], properties: { remplace: { enum: [...FETES.map((f) => f.code), null] } } } } },
    async (req) => changer(req.params.code, async (c, f, toutes, aujourdhui) => {
      const non = empeche(f, aujourdhui);
      if (non) throw new Refus(409, non);
      const autre = toutes.find((x) => x.id !== f.id && enCours(x, aujourdhui));
      if (autre && autre.code !== req.body.remplace) throw new Refus(409, `Une autre fête est active : ${nomFete(autre)}. Regardez la liste, puis recommencez.`);
      if (enCours(f, aujourdhui)) return;
      // Celle qu'il remplace ne lui est pas reproposée le lendemain.
      await c.query('UPDATE fete SET active = false, pas_avant = CASE WHEN jour >= $1 THEN jour + 1 ELSE pas_avant END WHERE active', [aujourdhui]);
      await c.query('UPDATE fete SET active = true, jour = $2, pas_avant = NULL WHERE id = $1', [f.id, jourDeFete(f.code, f.jour, aujourdhui)]);
    }));

  app.post<AvecCode>('/fetes/:code/arreter', { schema: { params } }, async (req) => changer(req.params.code, async (c, f) => {
    // Il l'arrête lui-même : on ne lui propose pas de la remettre demain.
    await c.query('UPDATE fete SET active = false, pas_avant = jour + 1 WHERE id = $1 AND active', [f.id]);
  }));

  app.post<AvecCode>('/fetes/:code/plus-tard', { schema: { params } }, async (req) => changer(req.params.code, async (c, f, _toutes, aujourdhui) => {
    await c.query('UPDATE fete SET pas_avant = $2 WHERE id = $1', [f.id, plusJours(aujourdhui, PLUS_TARD)]);
  }));
};

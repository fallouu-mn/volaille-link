import type { FastifyPluginAsync } from 'fastify';
import type pg from 'pg';
import { jourDakar } from '../partage/metier.ts';
import { DEFAUT, surLeSite } from '../partage/babacar.ts';
import type { ChangementBabacar, SurBabacar } from '../partage/modeles.ts';
import { noter } from './actions.ts';
import { unParUn, type Base } from './base.ts';
import { publier } from './fichiers.ts';
import { duDossier, type Cloudinary, type GenreFichier } from './photos.ts';
import { Refus } from './refus.ts';

const adresse = { type: ['string', 'null'], maxLength: 500 };
const texte = { type: 'string', maxLength: 600, pattern: '\\S' };
const corps = { type: 'object', additionalProperties: false, minProperties: 1, properties: {
  photoUrl: adresse, photoTravailUrl: adresse, photoLivraisonUrl: adresse, depuis: { type: ['integer', 'null'], minimum: 1950, maximum: 2100 },
  vocal: { type: ['object', 'null'], additionalProperties: false, required: ['url', 'texteFr', 'texteWo'], properties: { url: { type: 'string', maxLength: 500 }, texteFr: texte, texteWo: texte } } } };
const COLONNES = { photoUrl: 'babacar_photo_url', photoTravailUrl: 'babacar_travail_url', photoLivraisonUrl: 'babacar_livraison_url' } as const;

/** Change les réglages et note de quoi revenir en arrière. Les noms de colonnes viennent du code, jamais de la demande. */
export const changerReglage = (base: Base, travail: (c: pg.PoolClient, avant: Record<string, unknown>) => Promise<Record<string, unknown>>) => unParUn(base, async (c) => {
  const avant = (await c.query('SELECT to_jsonb(r) AS l FROM reglage r FOR UPDATE')).rows[0].l as Record<string, unknown>;
  const neuf = await travail(c, avant), noms = Object.keys(neuf);
  const apres = (await c.query(`UPDATE reglage r SET ${noms.map((n, i) => `${n} = $${i + 1}`).join(', ')} RETURNING to_jsonb(r) AS l`, noms.map((n) => neuf[n]))).rows[0].l;
  return { action: JSON.stringify(avant) === JSON.stringify(apres) ? null : await noter(c, 'REGLAGE', 1, avant, apres) };
});

export const routesBabacar: FastifyPluginAsync<{ base: Base; cloudinary: Cloudinary | null }> = async (app, { base, cloudinary }) => {
  app.get('/babacar', async (): Promise<SurBabacar> => {
    const { photo, photoRetiree, vocal, vocalRetire, texteFr, texteWo, ...r } = (await base.query<Pick<SurBabacar, 'photoTravailUrl' | 'photoLivraisonUrl' | 'depuis'> & Parameters<typeof surLeSite>[0]>(
      `SELECT babacar_photo_url AS photo, babacar_photo_retiree AS "photoRetiree", babacar_travail_url AS "photoTravailUrl", babacar_livraison_url AS "photoLivraisonUrl", babacar_depuis AS depuis,
        vocal_url AS vocal, vocal_retire AS "vocalRetire", vocal_texte_fr AS "texteFr", vocal_texte_wo AS "texteWo" FROM reglage`)).rows[0]!;
    const montre = surLeSite({ photo, photoRetiree, vocal, vocalRetire, texteFr, texteWo });
    // Le vocal livré avec le site n'a pas encore ses mots en wolof : le champ s'ouvre vide.
    return { ...r, photoUrl: montre.photoUrl, vocal: montre.vocal && { ...montre.vocal, texteWo: montre.vocal.texteWo ?? '' } };
  });

  app.patch<{ Body: ChangementBabacar }>('/babacar', { schema: { body: corps } }, async (req) => {
    const s = req.body;
    if (s.depuis && s.depuis >= Number(jourDakar().slice(0, 4))) throw new Refus(400, 'Choisissez une année déjà passée.');
    return changerReglage(base, async (c, avant) => {
      const neuf: Record<string, unknown> = {};
      const poser = async (colonne: string, url: string | null, genre: GenreFichier): Promise<void> => {
        // Le vocal livré avec le site : Babacar peut en changer le texte, par exemple pour écrire ses mots en wolof.
        if (url && url !== avant[colonne] && !(colonne === 'vocal_url' && url === DEFAUT.vocalUrl)) {
          if (!duDossier(cloudinary, url, genre)) throw new Refus(400, 'Ce fichier ne vient pas de votre espace. Choisissez-le de nouveau.');
          await publier(c, url);
        }
        neuf[colonne] = url;
      };
      for (const cle of Object.keys(COLONNES) as (keyof typeof COLONNES)[]) if (s[cle] !== undefined) await poser(COLONNES[cle], s[cle], 'image');
      if (s.photoUrl !== undefined) neuf.babacar_photo_retiree = s.photoUrl === null;
      if (s.vocal !== undefined) {
        neuf.vocal_retire = s.vocal === null;
        await poser('vocal_url', s.vocal?.url ?? null, 'video');
        neuf.vocal_texte_fr = s.vocal?.texteFr.trim() ?? null;
        neuf.vocal_texte_wo = s.vocal?.texteWo.trim() ?? null;
      }
      if (s.depuis !== undefined) neuf.babacar_depuis = s.depuis;
      return neuf;
    });
  });
};

import type { FastifyPluginAsync } from 'fastify';
import type pg from 'pg';
import { jourDakar } from '../partage/metier.ts';
import type { ChangementOffre, NouvelleOffre, OffreEspace } from '../partage/modeles.ts';
import { noter } from './actions.ts';
import { transaction, type Base } from './base.ts';
import { photoDuDossier, type Cloudinary } from './photos.ts';
import { parId, Refus, type ParId } from './refus.ts';
import { varier } from './stock.ts';

const LISTE = `SELECT o.id, o.type_id AS "typeId", t.nom_fr AS "nomType", o.eleveur_id AS "eleveurId", e.nom AS "nomEleveur", e.zone, e.actif AS "eleveurActif", o.poids, o.stock,
  o.stock_reference AS "stockReference", o.prix_eleveur AS "prixEleveur", o.prix_vente AS "prixVente", o.photo_url AS "photoUrl", o.photo_illustration AS "photoIllustration",
  o.visible, o.disponible_le AS "disponibleLe", o.stock_verifie_le AS "stockVerifieLe", o.exemple,
  -- Ce que les clients attendent de cet arrivage : les poulets déjà trouvés chez d'autres éleveurs ne comptent plus.
  CASE WHEN o.disponible_le IS NULL THEN 0 ELSE (SELECT coalesce(sum(greatest(0, c.quantite - coalesce((SELECT sum(p.quantite) FROM commande_part p WHERE p.commande_id = c.id), 0))), 0)::int
    FROM commande c WHERE c.offre_demandee_id = o.id AND c.type_id = o.type_id AND c.statut IN ('NOUVELLE','AVANCE_ATTENDUE')) END AS demandes
  FROM offre o JOIN type_poulet t ON t.id = o.type_id JOIN eleveur e ON e.id = o.eleveur_id`;

const id = { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER };
const prix = { type: 'integer', minimum: 1, maximum: 10_000_000 };
const stock = (minimum: number) => ({ type: 'integer', minimum, maximum: 1_000_000 });
const jour = { type: ['string', 'null'], pattern: '^\\d{4}-\\d{2}-\\d{2}$' };
const details = { poids: { type: ['string', 'null'], maxLength: 40 }, photoUrl: { type: ['string', 'null'], maxLength: 500 }, photoIllustration: { type: 'boolean' }, disponibleLe: jour };
const corps = (required: string[], properties: object) => ({ type: 'object', additionalProperties: false, required, properties });

const PRIX = 'Votre prix doit être plus haut que celui de l’éleveur.';
const verifierJour = (j: string): void => {
  const d = new Date(`${j}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== j) throw new Refus(400, 'Cette date n’existe pas.');
  if (j <= jourDakar()) throw new Refus(400, 'Choisissez une date à partir de demain.');
};

type Ligne = Record<string, unknown>;

export const routesOffres: FastifyPluginAsync<{ base: Base; cloudinary: Cloudinary | null }> = async (app, { base, cloudinary }) => {
  const verifierPhoto = (url: string | null | undefined): void => {
    if (url && !photoDuDossier(cloudinary, url)) throw new Refus(400, 'Cette photo ne vient pas de votre espace. Choisissez-la de nouveau.');
  };

  /** Verrouille l'offre, la change, puis note de quoi revenir en arrière. */
  const changer = (offreId: number, travail: (c: pg.PoolClient, avant: Ligne) => Promise<void>) => transaction(base, async (c) => {
    const lire = async (): Promise<Ligne | undefined> => (await c.query<{ l: Ligne }>('SELECT to_jsonb(o) AS l FROM offre o WHERE id = $1 FOR UPDATE', [offreId])).rows[0]?.l;
    const avant = await lire();
    if (!avant) throw new Refus(404, 'Cette offre n’existe plus.');
    await travail(c, avant);
    const action = await noter(c, 'OFFRE', offreId, avant, (await lire())!);
    return { action, offre: (await c.query<OffreEspace>(`${LISTE} WHERE o.id = $1`, [offreId])).rows[0]! };
  });

  app.get('/offres', async () => (await base.query<OffreEspace>(`${LISTE} ORDER BY o.disponible_le NULLS FIRST, o.id DESC`)).rows);

  app.post<{ Body: NouvelleOffre }>('/offres', { schema: { body: corps(['typeId', 'eleveurId', 'stock', 'prixEleveur', 'prixVente'],
    { typeId: id, eleveurId: id, stock: stock(1), prixEleveur: prix, prixVente: prix, ...details }) } }, async (req, rep) => {
    const o = req.body;
    if (o.prixVente <= o.prixEleveur) throw new Refus(400, PRIX);
    if (o.disponibleLe) verifierJour(o.disponibleLe);
    verifierPhoto(o.photoUrl);
    return rep.code(201).send(await transaction(base, async (c) => {
      if (!(await c.query('SELECT 1 FROM type_poulet WHERE id = $1', [o.typeId])).rowCount) throw new Refus(400, 'Choisissez un type de poulet.');
      if (!(await c.query('SELECT 1 FROM eleveur WHERE id = $1', [o.eleveurId])).rowCount) throw new Refus(400, 'Choisissez un éleveur.');
      const offreId = (await c.query<{ id: number }>(`INSERT INTO offre (type_id, eleveur_id, poids, stock, stock_reference, prix_eleveur, prix_vente, photo_url, photo_illustration, disponible_le, exemple)
        SELECT $1, e.id, $3, $4, $4, $5, $6, $7, $8, $9, e.exemple FROM eleveur e WHERE e.id = $2 RETURNING id`,
      [o.typeId, o.eleveurId, o.poids?.trim() || null, o.stock, o.prixEleveur, o.prixVente, o.photoUrl ?? null, Boolean(o.photoUrl && o.photoIllustration), o.disponibleLe ?? null])).rows[0]!.id;
      await c.query(`INSERT INTO mouvement_stock (offre_id, variation, motif) VALUES ($1, $2, 'CREATION')`, [offreId, o.stock]);
      return { action: await noter(c, 'AJOUT_OFFRE', offreId), offre: (await c.query<OffreEspace>(`${LISTE} WHERE o.id = $1`, [offreId])).rows[0]! };
    }));
  });

  app.patch<ParId & { Body: ChangementOffre }>('/offres/:id', { schema: { params: parId, body: { ...corps([], { prixEleveur: prix, prixVente: prix, visible: { type: 'boolean' }, ...details, disponibleLe: { ...jour, type: 'string' } }), minProperties: 1 } } }, async (req) => {
    const o = req.body;
    if (o.disponibleLe) verifierJour(o.disponibleLe);
    verifierPhoto(o.photoUrl);
    return changer(Number(req.params.id), async (c, avant) => {
      if (o.disponibleLe && !avant.disponible_le) throw new Refus(409, 'Ces poulets sont déjà disponibles. Pour un arrivage, ajoutez une nouvelle offre.');
      if ((o.prixVente ?? Number(avant.prix_vente)) <= (o.prixEleveur ?? Number(avant.prix_eleveur))) throw new Refus(400, PRIX);
      const photo = o.photoUrl === undefined ? avant.photo_url : o.photoUrl;
      await c.query('UPDATE offre SET prix_eleveur = $2, prix_vente = $3, poids = $4, visible = $5, disponible_le = $6, photo_url = $7, photo_illustration = $8, version = version + 1 WHERE id = $1',
        [avant.id, o.prixEleveur ?? avant.prix_eleveur, o.prixVente ?? avant.prix_vente, o.poids === undefined ? avant.poids : o.poids?.trim() || null, o.visible ?? avant.visible,
          o.disponibleLe ?? avant.disponible_le, photo, Boolean(photo) && (o.photoIllustration ?? avant.photo_illustration)]);
    });
  });

  app.post<ParId & { Body: { stock?: number; variation?: number } }>('/offres/:id/stock', { schema: { params: parId, body: { ...corps([], { stock: stock(0), variation: { type: 'integer', minimum: -1_000_000, maximum: 1_000_000, not: { const: 0 } } }), minProperties: 1, maxProperties: 1 } } },
    async (req) => changer(Number(req.params.id), async (c, avant) => {
      const actuel = Number(avant.stock), variation = req.body.variation ?? req.body.stock! - actuel;
      if (actuel + variation > 1_000_000) throw new Refus(400, 'Ce nombre est trop grand.');
      if (variation) await varier(c, Number(avant.id), variation, 'CORRECTION');
      await c.query('UPDATE offre SET stock_verifie_le = now() WHERE id = $1', [avant.id]);
    }));

  app.post<ParId>('/offres/:id/verifier', { schema: { params: parId } }, async (req) => changer(Number(req.params.id), async (c, avant) => {
    if (avant.disponible_le) throw new Refus(409, 'Ces poulets ne sont pas encore arrivés.');
    await c.query('UPDATE offre SET stock_verifie_le = now() WHERE id = $1', [avant.id]);
  }));

  // « Ils sont arrivés » : la seule façon de rendre un arrivage disponible, avec le nombre compté par Babacar.
  app.post<ParId & { Body: { stock: number } }>('/offres/:id/arriver', { schema: { params: parId, body: corps(['stock'], { stock: stock(1) }) } }, async (req) => changer(Number(req.params.id), async (c, avant) => {
    if (!avant.disponible_le) throw new Refus(409, 'Cet arrivage est déjà confirmé.');
    const variation = req.body.stock - Number(avant.stock);
    if (variation) await varier(c, Number(avant.id), variation, 'CORRECTION');
    await c.query('UPDATE offre SET disponible_le = NULL, stock_verifie_le = now(), version = version + 1 WHERE id = $1', [avant.id]);
  }));
};

import type { FastifyPluginAsync } from 'fastify';
import type pg from 'pg';
import { jourDakar, plusJours } from '../partage/metier.ts';
import type { AjoutLots, Arrivee, ChangementOffre, LotsAjoutes, NouveauLot, NouvelleOffre, OffreEspace, ReservationsArrivage } from '../partage/modeles.ts';
import { ditPoids, GRAMMES } from '../partage/poids.ts';
import { noter } from './actions.ts';
import { unParUn, type Base } from './base.ts';
import { lireCommandes, photographier } from './commandes.ts';
import { CORPS_ELEVEUR, creerEleveur } from './espace-eleveurs.ts';
import { CORPS_TYPE, trouverOuCreerType } from './espace-types.ts';
import { publier } from './fichiers.ts';
import { photoDuDossier, type Cloudinary } from './photos.ts';
import { parId, Refus, type ParId } from './refus.ts';
import { confirmerPayees, mettreEnVente, suivreArrivage } from './reservations.ts';
import { varier } from './stock.ts';

export const OFFRES_ESPACE = `SELECT o.id, o.type_id AS "typeId", t.nom_fr AS "nomType", o.eleveur_id AS "eleveurId", e.nom AS "nomEleveur", e.zone, e.actif AS "eleveurActif", o.poids, o.stock,
  o.stock_reference AS "stockReference", o.prix_eleveur AS "prixEleveur", o.prix_vente AS "prixVente", o.photo_url AS "photoUrl", o.photo_illustration AS "photoIllustration",
  o.visible, o.disponible_le AS "disponibleLe", o.stock_verifie_le AS "stockVerifieLe", o.exemple, o.sexe, o.note,
  CASE WHEN o.ne_vers IS NOT NULL THEN greatest(1, (greatest((now() AT TIME ZONE 'Africa/Dakar')::date, o.disponible_le) - o.ne_vers) / 7) END AS "ageSemaines",
  o.compte_le AS "compteLe", o.prevus, o.arrives, g.gardes, g.reservations,
  -- « Prévenez-moi » : ceux qui attendent encore, et si le site vend de nouveau ces poulets.
  (SELECT count(*)::int FROM attente_retour a WHERE a.offre_id = o.id AND a.prevenu_le IS NULL) AS attentes, coalesce((SELECT p.stock > 0 FROM offre_publique p WHERE p.id = o.id), false) AS "enVente",
  -- Ce que les clients demandent encore sur cet arrivage : ni les réservations acceptées, ni les poulets trouvés chez d'autres éleveurs.
  CASE WHEN o.disponible_le IS NULL THEN 0 ELSE (SELECT coalesce(sum(greatest(0, c.quantite - coalesce((SELECT sum(p.quantite) FROM commande_part p WHERE p.commande_id = c.id), 0))), 0)::int
    FROM commande c WHERE c.offre_demandee_id = o.id AND c.type_id = o.type_id AND c.reservee_sur_id IS NULL AND c.statut IN ('NOUVELLE','AVANCE_ATTENDUE')) END AS demandes
  FROM offre o JOIN type_poulet t ON t.id = o.type_id JOIN eleveur e ON e.id = o.eleveur_id
  CROSS JOIN LATERAL (SELECT coalesce(sum(c.quantite), 0)::int AS gardes, count(*)::int AS reservations FROM commande c WHERE c.reservee_sur_id = o.id) g`;

const id = { type: 'integer', minimum: 1, maximum: Number.MAX_SAFE_INTEGER };
const prix = { type: 'integer', minimum: 1, maximum: 10_000_000 };
const stock = (minimum: number) => ({ type: 'integer', minimum, maximum: 1_000_000 });
const jour = { type: ['string', 'null'], pattern: '^\\d{4}-\\d{2}-\\d{2}$' };
const details = { poids: { type: ['string', 'null'], maxLength: 40 }, photoUrl: { type: ['string', 'null'], maxLength: 500 }, photoIllustration: { type: 'boolean' }, disponibleLe: jour };
const grammes = { type: ['integer', 'null'], minimum: GRAMMES.min, maximum: GRAMMES.max };
const precisions = { ageSemaines: { type: ['integer', 'null'], minimum: 1, maximum: 200 }, sexe: { enum: ['COQ', 'POULE', null] }, note: { type: ['string', 'null'], maxLength: 500 } };
const corps = (required: string[], properties: object) => ({ type: 'object', additionalProperties: false, required, properties });

const PRIX = 'Votre prix doit être plus haut que celui de l’éleveur.';
export const dateReelle = (j: string): void => {
  const d = new Date(`${j}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== j) throw new Refus(400, 'Cette date n’existe pas.');
};
const verifierJour = (j: string): void => {
  dateReelle(j);
  if (j <= jourDakar()) throw new Refus(400, 'Choisissez une date à partir de demain.');
};

const POIDS = 'Le poids commence par le plus petit : de 1,5 à 1,8 kg.';
/** Les deux nombres ensemble, dans l'ordre, ou aucun des deux. */
const poidsFaux = (min?: number | null, max?: number | null): boolean => typeof min !== typeof max || (min ?? 0) > (max ?? 0);
/** L'âge est donné pour aujourd'hui, ou pour le jour où ils seront prêts. On garde le jour où ils seraient nés : l'âge avance tout seul. */
const neVers = (semaines: number | null, disponibleLe: string | null): string | null => (semaines === null ? null : plusJours(disponibleLe ?? jourDakar(), -7 * semaines));

const UN_LOT = corps(['typeId', 'poidsMin', 'poidsMax', 'stock', 'prixEleveur', 'prixVente', 'disponibleLe', 'ageSemaines', 'sexe', 'note', 'photoUrl', 'photoIllustration'],
  { typeId: { ...id, type: ['integer', 'null'] }, poidsMin: grammes, poidsMax: grammes, stock: stock(1), prixEleveur: prix, prixVente: prix, ...precisions, photoUrl: details.photoUrl, photoIllustration: details.photoIllustration, disponibleLe: jour });
const LOTS = corps(['cle', 'eleveurId', 'lots'], { cle: { type: 'string', pattern: '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' }, eleveurId: { ...id, type: ['integer', 'null'] }, eleveur: CORPS_ELEVEUR, type: CORPS_TYPE, lots: { type: 'array', minItems: 1, maxItems: 30, items: UN_LOT } });

type Ligne = Record<string, unknown>;

export const routesOffres: FastifyPluginAsync<{ base: Base; cloudinary: Cloudinary | null }> = async (app, { base, cloudinary }) => {
  const verifierPhoto = (url: string | null | undefined): void => {
    if (url && !photoDuDossier(cloudinary, url)) throw new Refus(400, 'Cette photo ne vient pas de votre espace. Choisissez-la de nouveau.');
  };

  const lire = async (c: pg.PoolClient, offreId: number): Promise<Ligne> => {
    const l = (await c.query<{ l: Ligne }>('SELECT to_jsonb(o) AS l FROM offre o WHERE id = $1 AND retire_le IS NULL FOR UPDATE', [offreId])).rows[0]?.l;
    if (!l) throw new Refus(404, 'Cette offre n’existe plus.');
    return l;
  };
  /** Verrouille l'offre, la change, puis note de quoi revenir en arrière. */
  const changer = (offreId: number, travail: (c: pg.PoolClient, avant: Ligne) => Promise<void>) => unParUn(base, async (c) => {
    const avant = await lire(c, offreId);
    await travail(c, avant);
    if (avant.disponible_le) await suivreArrivage(c, offreId);
    const action = await noter(c, 'OFFRE', offreId, avant, await lire(c, offreId));
    return { action, offre: (await c.query<OffreEspace>(`${OFFRES_ESPACE} WHERE o.id = $1`, [offreId])).rows[0]! };
  });

  /** Un lot de plus chez cet éleveur, avec son mouvement de stock. */
  const ajouter = async (c: pg.PoolClient, eleveurId: number, typeId: number, l: Partial<NouveauLot> & Pick<NouveauLot, 'stock' | 'prixEleveur' | 'prixVente'> & { poids?: string | null }, cle: string | null = null): Promise<number> => {
    if (!(await c.query('SELECT 1 FROM type_poulet WHERE id = $1 AND retire_le IS NULL', [typeId])).rowCount) throw new Refus(400, 'Choisissez un type de poulet.');
    if (l.photoUrl) await publier(c, l.photoUrl);
    const offreId = (await c.query<{ id: number }>(`INSERT INTO offre (type_id, eleveur_id, poids, stock, stock_reference, prix_eleveur, prix_vente, photo_url, photo_illustration, disponible_le, ne_vers, sexe, note, cle_ajout, exemple)
      SELECT $1, e.id, $3, $4, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, e.exemple FROM eleveur e WHERE e.id = $2 RETURNING id`,
    [typeId, eleveurId, l.poidsMin ? ditPoids(l.poidsMin, l.poidsMax!) : l.poids ?? null, l.stock, l.prixEleveur, l.prixVente, l.photoUrl ?? null, Boolean(l.photoUrl && l.photoIllustration), l.disponibleLe ?? null,
      neVers(l.ageSemaines ?? null, l.disponibleLe ?? null), l.sexe ?? null, l.note?.trim() || null, cle])).rows[0]!.id;
    await c.query(`INSERT INTO mouvement_stock (offre_id, variation, motif) VALUES ($1, $2, 'CREATION')`, [offreId, l.stock]);
    return offreId;
  };

  app.get('/offres', async () => (await base.query<OffreEspace>(`${OFFRES_ESPACE} WHERE o.retire_le IS NULL ORDER BY o.disponible_le NULLS FIRST, o.id DESC`)).rows);

  app.post<{ Body: NouvelleOffre }>('/offres', { schema: { body: corps(['typeId', 'eleveurId', 'stock', 'prixEleveur', 'prixVente'],
    { typeId: id, eleveurId: id, stock: stock(1), prixEleveur: prix, prixVente: prix, ...details }) } }, async (req, rep) => {
    const o = req.body;
    if (o.prixVente <= o.prixEleveur) throw new Refus(400, PRIX);
    if (o.disponibleLe) verifierJour(o.disponibleLe);
    verifierPhoto(o.photoUrl);
    return rep.code(201).send(await unParUn(base, async (c) => {
      if (!(await c.query('SELECT 1 FROM eleveur WHERE id = $1 AND retire_le IS NULL', [o.eleveurId])).rowCount) throw new Refus(400, 'Choisissez un éleveur.');
      const offreId = await ajouter(c, o.eleveurId, o.typeId, { ...o, poids: o.poids?.trim() || null });
      return { action: await noter(c, 'AJOUT_OFFRE', offreId), offre: (await c.query<OffreEspace>(`${OFFRES_ESPACE} WHERE o.id = $1`, [offreId])).rows[0]! };
    }));
  });

  // Un éleveur et un ou plusieurs lots, en une fois. Un seul lot refusé, et rien n'est enregistré.
  app.post<{ Body: AjoutLots }>('/lots', { schema: { body: LOTS } }, async (req, rep) => {
    const { cle, eleveurId, eleveur, type, lots } = req.body;
    if ((eleveurId === null) !== Boolean(eleveur)) throw new Refus(400, 'Choisissez un éleveur.');
    if (lots.some((l) => l.typeId === null) !== Boolean(type)) throw new Refus(400, 'Choisissez un type de poulet.');
    verifierPhoto(type?.photoUrl);
    lots.forEach((l, i) => {
      const non = (phrase: string): never => { throw new Refus(400, lots.length > 1 ? `Lot ${i + 1} : ${phrase[0]!.toLowerCase()}${phrase.slice(1)}` : phrase); };
      if (poidsFaux(l.poidsMin, l.poidsMax)) non(POIDS);
      if (l.prixVente <= l.prixEleveur) non(PRIX);
      if (l.disponibleLe) verifierJour(l.disponibleLe);
      verifierPhoto(l.photoUrl);
    });
    return rep.code(201).send(await unParUn(base, async (c): Promise<LotsAjoutes> => {
      const lire = async (ids: number[]) => (await c.query<OffreEspace>(`${OFFRES_ESPACE} WHERE o.id = ANY($1::bigint[]) ORDER BY o.id`, [ids])).rows;
      const deja = (await c.query<{ id: number }>('SELECT id FROM offre WHERE cle_ajout = $1 AND retire_le IS NULL', [cle])).rows.map((o) => o.id);
      // La réponse s'était perdue en route : les lots sont là, on la redonne.
      if (deja.length) return { action: null, offres: await lire(deja) };
      const nouveau = type && await trouverOuCreerType(c, type), chez = eleveur ? await creerEleveur(c, eleveur) : eleveurId!, ids: number[] = [];
      if (!(await c.query('SELECT 1 FROM eleveur WHERE id = $1 AND retire_le IS NULL', [chez])).rowCount) throw new Refus(400, 'Choisissez un éleveur.');
      for (const l of lots) ids.push(await ajouter(c, chez, l.typeId ?? nouveau!.id, l, cle));
      return { action: await noter(c, 'AJOUT_LOTS', ids[0]!, {}, { offres: ids, eleveur: eleveur ? chez : null, type: nouveau?.neuf ? nouveau.id : null }), offres: await lire(ids) };
    }));
  });

  app.patch<ParId & { Body: ChangementOffre }>('/offres/:id', { schema: { params: parId, body: { ...corps([], { prixEleveur: prix, prixVente: prix, visible: { type: 'boolean' }, ...details, ...precisions, poidsMin: grammes, poidsMax: grammes, disponibleLe: { ...jour, type: 'string' } }), minProperties: 1 } } }, async (req) => {
    const o = req.body;
    if (o.disponibleLe) verifierJour(o.disponibleLe);
    if (poidsFaux(o.poidsMin, o.poidsMax)) throw new Refus(400, POIDS);
    const poids = o.poidsMin === undefined ? o.poids?.trim() || (o.poids === undefined ? undefined : null) : o.poidsMin && ditPoids(o.poidsMin, o.poidsMax!);
    verifierPhoto(o.photoUrl);
    return changer(Number(req.params.id), async (c, avant) => {
      if (o.disponibleLe && !avant.disponible_le) throw new Refus(409, 'Ces poulets sont déjà disponibles. Pour un arrivage, ajoutez une nouvelle offre.');
      if ((o.prixVente ?? Number(avant.prix_vente)) <= (o.prixEleveur ?? Number(avant.prix_eleveur))) throw new Refus(400, PRIX);
      if (o.disponibleLe && avant.compte_le) {
        // Rien n'est arrivé : la nouvelle date remet l'arrivage en attente, avec le nombre annoncé. Les réservations restent.
        if (avant.arrives) throw new Refus(409, 'Des poulets de cet arrivage sont déjà là. Réglez les réservations, puis ajoutez un nouvel arrivage.');
        if (avant.prevus) await varier(c, Number(avant.id), Number(avant.prevus), 'CORRECTION');
        await c.query('UPDATE offre SET compte_le = NULL, prevus = NULL, prevus_le = NULL, arrives = NULL WHERE id = $1', [avant.id]);
      }
      const photo = o.photoUrl === undefined ? avant.photo_url : o.photoUrl;
      if (o.photoUrl && o.photoUrl !== avant.photo_url) await publier(c, o.photoUrl);
      await c.query('UPDATE offre SET prix_eleveur = $2, prix_vente = $3, poids = $4, visible = $5, disponible_le = $6, photo_url = $7, photo_illustration = $8, ne_vers = $9, sexe = $10, note = $11, version = version + 1 WHERE id = $1',
        [avant.id, o.prixEleveur ?? avant.prix_eleveur, o.prixVente ?? avant.prix_vente, poids === undefined ? avant.poids : poids, o.visible ?? avant.visible,
          o.disponibleLe ?? avant.disponible_le, photo, Boolean(photo) && (o.photoIllustration ?? avant.photo_illustration),
          o.ageSemaines === undefined ? avant.ne_vers : neVers(o.ageSemaines, o.disponibleLe ?? avant.disponible_le as string | null), o.sexe === undefined ? avant.sexe : o.sexe, o.note === undefined ? avant.note : o.note?.trim() || null]);
    });
  });

  app.post<ParId & { Body: { stock?: number; variation?: number } }>('/offres/:id/stock', { schema: { params: parId, body: { ...corps([], { stock: stock(0), variation: { type: 'integer', minimum: -1_000_000, maximum: 1_000_000, not: { const: 0 } } }), minProperties: 1, maxProperties: 1 } } },
    async (req) => changer(Number(req.params.id), async (c, avant) => {
      const actuel = Number(avant.stock), variation = req.body.variation ?? req.body.stock! - actuel;
      if (actuel + variation > 1_000_000) throw new Refus(400, 'Ce nombre est trop grand.');
      if (variation) await varier(c, Number(avant.id), variation, 'CORRECTION');
      // Un arrivage recompté pendant le règlement : le nombre d'arrivés suit.
      await c.query('UPDATE offre SET stock_verifie_le = now(), arrives = CASE WHEN disponible_le IS NOT NULL THEN arrives + $2 ELSE arrives END WHERE id = $1', [avant.id, variation]);
    }));

  app.post<ParId>('/offres/:id/verifier', { schema: { params: parId } }, async (req) => changer(Number(req.params.id), async (c, avant) => {
    if (avant.disponible_le) throw new Refus(409, 'Ces poulets ne sont pas encore arrivés.');
    await c.query('UPDATE offre SET stock_verifie_le = now() WHERE id = $1', [avant.id]);
  }));

  // « Ils sont arrivés » : Babacar compte. 0 veut dire que rien n'est venu. L'arrivée et les commandes qu'elle confirme s'annulent ensemble.
  app.post<ParId & { Body: { stock: number } }>('/offres/:id/arriver', { schema: { params: parId, body: corps(['stock'], { stock: stock(0) }) } }, async (req): Promise<Arrivee> => unParUn(base, async (c) => {
    const offreId = Number(req.params.id), arrives = req.body.stock, avant = await lire(c, offreId);
    if (!avant.disponible_le || avant.compte_le) throw new Refus(409, 'Cet arrivage est déjà confirmé.');
    const reservations = (await c.query<{ id: number; statut: string }>('SELECT id, statut FROM commande WHERE reservee_sur_id = $1 ORDER BY id', [offreId])).rows;
    const variation = arrives - Number(avant.stock);
    if (variation) await varier(c, offreId, variation, 'CORRECTION');
    await c.query('UPDATE offre SET compte_le = now(), prevus = $2, prevus_le = disponible_le, arrives = $3, stock_verifie_le = now(), version = version + 1 WHERE id = $1', [offreId, avant.stock, arrives]);
    const payees = reservations.filter((r) => r.statut === 'RESERVEE').map((r) => r.id), photos = await photographier(c, payees);
    const confirmees = await confirmerPayees(c, offreId, payees);
    await suivreArrivage(c, offreId);
    // Le stock noté est celui du comptage : « Annuler » remet d'abord les poulets des commandes, puis le nombre annoncé.
    const action = await noter(c, 'ARRIVAGE', offreId, { offre: avant, commandes: confirmees ? photos : [] }, { offre: { ...await lire(c, offreId), stock: arrives }, commandes: confirmees ? await photographier(c, payees) : [] });
    return { action, offre: (await c.query<OffreEspace>(`${OFFRES_ESPACE} WHERE o.id = $1`, [offreId])).rows[0]!, confirmees, aDecider: reservations.length - confirmees };
  }));

  // Rien n'est arrivé et il n'y aura pas de nouvelle date. Seulement quand chaque réservation est réglée.
  app.post<ParId>('/offres/:id/terminer', { schema: { params: parId } }, async (req) => changer(Number(req.params.id), async (c, avant) => {
    if (!avant.disponible_le || !avant.compte_le) throw new Refus(409, 'Il n’y a pas d’arrivage à terminer ici.');
    if ((await c.query('SELECT 1 FROM commande WHERE reservee_sur_id = $1 LIMIT 1', [avant.id])).rowCount) throw new Refus(409, 'Il reste des réservations à régler.');
    await mettreEnVente(c, Number(avant.id));
  }));

  app.get<ParId>('/offres/:id/reservations', { schema: { params: parId } }, async (req): Promise<ReservationsArrivage> => {
    const [offre, commandes] = await Promise.all([
      base.query<OffreEspace>(`${OFFRES_ESPACE} WHERE o.id = $1 AND o.retire_le IS NULL`, [req.params.id]),
      lireCommandes(base, `WHERE c.reservee_sur_id = $1 OR c.statut = 'NOUVELLE' AND c.offre_demandee_id = $1 AND c.type_id = (SELECT type_id FROM offre WHERE id = $1) ORDER BY c.cree_le, c.id`, [req.params.id]),
    ]);
    if (!offre.rows[0]) throw new Refus(404, 'Cette offre n’existe plus.');
    return { offre: offre.rows[0], reservations: commandes.filter((x) => x.reserveeSurId !== null), demandes: commandes.filter((x) => x.reserveeSurId === null) };
  });
};

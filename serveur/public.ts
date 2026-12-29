import type { FastifyPluginAsync } from 'fastify';
import type pg from 'pg';
import { surLeSite } from '../partage/babacar.ts';
import { ansDepuis, lienWhatsApp, messageClient, normaliserNumeroClient, type Region } from '../partage/metier.ts';
import type { Accueil, CommandeCreee, FetePublique, GenreClient, NouvelleAttente, NouvelleCommande, Occasion, OffrePublique } from '../partage/modeles.ts';
import { nomGenre, nomOccasion, OCCASIONS } from '../partage/textes.ts';
import { transaction, type Base } from './base.ts';
import { creerCommande } from './commandes.ts';
import { enMoyens } from './espace-reglages.ts';
import { compterEnvoi, oublierEnvois, verifierEnvois } from './limite.ts';
import type { Notifications } from './notifications.ts';
import { NUMERO_REFUSE, parId, Refus, type ParId } from './refus.ts';

// Lecture par la vue « offre_publique » uniquement : elle ne contient ni prix ni éleveur.
const OFFRES = `SELECT id, type_id AS "typeId", nom_fr AS "nomFr", nom_wo AS "nomWo", zone, poids, stock, stock_reference AS "stockReference",
  photo_url AS "photoUrl", photo_illustration AS "photoIllustration", disponible_le AS "disponibleLe", stock_verifie_le AS "stockVerifieLe", age_semaines AS "ageSemaines", sexe
  FROM offre_publique`;
const AUJOURDHUI = `(now() AT TIME ZONE 'Africa/Dakar')::date`;

const texte = (maxLength: number) => ({ type: 'string', maxLength, pattern: '\\S' });
const telephone = { type: 'string', maxLength: 40 };
const langue = { enum: ['fr', 'wo'] };
// Un robot remplit tout ce qu'il voit : ce champ est invisible, donc vide pour un humain.
const site = { type: 'string', maxLength: 0 };
const corps = (properties: object) => ({ type: 'object', additionalProperties: false, required: Object.keys(properties), properties });
const numeroOuRien = { type: ['integer', 'null'], minimum: 1, maximum: Number.MAX_SAFE_INTEGER };
const COMMANDE = corps({ offreId: numeroOuRien, typeId: numeroOuRien, quantite: { type: 'integer', minimum: 1, maximum: 100_000 }, pretACuire: { type: 'boolean' }, occasion: { enum: [...OCCASIONS.map(([o]) => o), null] },
  nom: texte(120), telephone, genre: { enum: ['PARTICULIER', 'RESTAURANT', 'HOTEL', 'TRAITEUR'] }, lieu: texte(160), dateSouhaitee: { type: ['string', 'null'], pattern: '^\\d{4}-\\d{2}-\\d{2}$' }, langue,
  cle: { type: 'string', pattern: '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' }, site });
const ATTENTE = corps({ nom: texte(120), telephone, langue, site });

const numeroValable = (saisi: string): string => {
  const n = normaliserNumeroClient(saisi);
  if (!n) throw new Refus(400, NUMERO_REFUSE);
  return n;
};

/** Le message déjà écrit pour Babacar, relu dans la base : le même envoi donne toujours la même réponse. */
async function reponse(c: pg.PoolClient, ou: 'id' | 'cle_envoi', valeur: number | string): Promise<CommandeCreee | undefined> {
  const l = (await c.query<{ reference: string; quantite: number; libre: boolean; poids: string | null; nomFr: string | null; nomWo: string | null; pretACuire: boolean; occasion: Occasion | null; zone: string | null; arrivage: string | null; nom: string; telephone: string; genre: GenreClient;
    lieu: string; region: Region; date: string | null; langue: 'fr' | 'wo'; avance: boolean; whatsapp: string }>(
    `SELECT c.reference, c.quantite, c.offre_demandee_id IS NULL AS libre, c.poids, t.nom_fr AS "nomFr", coalesce(t.nom_wo, t.nom_fr) AS "nomWo", c.pret_a_cuire AS "pretACuire", c.occasion, e.zone, o.disponible_le AS arrivage, c.nom_donne AS nom, cl.telephone, coalesce(c.genre_donne, cl.genre) AS genre,
      c.lieu, c.region, c.date_souhaitee AS date, c.langue, c.quantite >= c.seuil_avance AS avance, r.whatsapp
    FROM commande c JOIN client cl ON cl.id = c.client_id CROSS JOIN reglage r LEFT JOIN type_poulet t ON t.id = c.type_id LEFT JOIN offre o ON o.id = c.offre_demandee_id LEFT JOIN eleveur e ON e.id = o.eleveur_id
    WHERE c.${ou} = $1`, [valeur])).rows[0];
  if (!l) return undefined;
  const message = messageClient({ ...l, type: l.langue === 'wo' ? l.nomWo : l.nomFr, occasion: l.occasion && nomOccasion(l.occasion, l.langue), genre: nomGenre(l.genre, l.langue) }, l.langue);
  return { reference: l.reference, message, lienWhatsApp: lienWhatsApp(l.whatsapp, message) };
}

export const routesPubliques: FastifyPluginAsync<{ base: Base; notifications: Notifications }> = async (app, { base, notifications }) => {
  // Le stock change souvent : rien ne reste en mémoire dans un navigateur ou chez un intermédiaire.
  app.addHook('onSend', async (_req, rep) => { void rep.header('Cache-Control', 'no-store'); });

  app.get('/sante', async () => {
    await base.query('SELECT 1');
    return { ok: true };
  });

  app.get('/accueil', async (): Promise<Accueil> => {
    const [reglages, types, avis, fete] = await Promise.all([
      base.query<Omit<Accueil, 'avis' | 'types' | 'moyensPaiement' | 'fete' | 'experience' | 'photoUrl' | 'visageUrl' | 'vocalUrl' | 'vocalTexteFr' | 'vocalTexteWo'> & { photo: string | null; photoRetiree: boolean; vocal: string | null; vocalRetire: boolean; vocalFr: string | null; vocalWo: string | null; depuis: number | null; moyens: string }>(
        `SELECT (SELECT coalesce(sum(stock), 0)::int FROM offre_publique WHERE disponible_le IS NULL) AS disponibles, whatsapp, heure_debut AS "heureDebut", heure_fin AS "heureFin", seuil_avance AS "seuilAvance",
          moyens_paiement AS moyens, vocal_url AS vocal, vocal_retire AS "vocalRetire", vocal_texte_fr AS "vocalFr", vocal_texte_wo AS "vocalWo", babacar_depuis AS depuis, babacar_photo_url AS photo, babacar_photo_retiree AS "photoRetiree", babacar_travail_url AS "photoTravailUrl", babacar_livraison_url AS "photoLivraisonUrl" FROM reglage`),
      base.query<Accueil['types'][number]>('SELECT id, nom_fr AS "nomFr", coalesce(nom_wo, nom_fr) AS "nomWo", description_fr AS "descriptionFr", description_wo AS "descriptionWo", photo_url AS "photoUrl", rare FROM type_poulet WHERE retire_le IS NULL AND NOT masque ORDER BY ordre, id'),
      base.query<Accueil['avis'][number]>(`SELECT a.id, a.texte, coalesce(a.genre, c.genre_donne, cl.genre) AS genre, a.zone, CASE WHEN a.accord_nom THEN a.nom END AS nom
        FROM avis a LEFT JOIN commande c ON c.id = a.commande_id LEFT JOIN client cl ON cl.id = c.client_id
        WHERE a.publie AND a.accord AND c.exemple IS NOT TRUE ORDER BY a.recu_le DESC, a.id DESC LIMIT 3`),
      // Activée par Babacar. Le lendemain de sa date, elle n'est plus envoyée : personne n'a rien à faire.
      base.query<FetePublique>(`SELECT code, nom_fr AS "nomFr", nom_wo AS "nomWo", texte_fr AS "texteFr", texte_wo AS "texteWo", jour, confirmee FROM fete WHERE active AND (jour IS NULL OR jour >= ${AUJOURDHUI})`),
    ]);
    const { photo, photoRetiree, vocal, vocalRetire, vocalFr, vocalWo, depuis, moyens, ...r } = reglages.rows[0]!;
    const bab = surLeSite({ photo, photoRetiree, vocal, vocalRetire, texteFr: vocalFr, texteWo: vocalWo });
    return { ...r, photoUrl: bab.photoUrl, visageUrl: bab.visageUrl, vocalUrl: bab.vocal?.url ?? null, vocalTexteFr: bab.vocal?.texteFr ?? null, vocalTexteWo: bab.vocal?.texteWo ?? null, experience: depuis && ansDepuis(depuis), moyensPaiement: enMoyens(moyens), types: types.rows, fete: fete.rows[0] ?? null, avis: avis.rows };
  });

  app.get('/offres', async () => (await base.query<OffrePublique>(`${OFFRES} ORDER BY disponible_le NULLS FIRST, stock = 0, id`)).rows);

  app.get<ParId>('/offres/:id', { schema: { params: parId } },
    async (req, rep) => (await base.query<OffrePublique>(`${OFFRES} WHERE id = $1`, [req.params.id])).rows[0]
      ?? rep.code(404).send({ message: 'Cette offre n’existe plus.' }));

  // Rien n'est retiré du stock, et une quantité plus grande que le stock est acceptée : Babacar peut réunir plusieurs éleveurs.
  // Sauf pour un arrivage : une réservation tient sur un seul arrivage, dans ce qu'il reste à réserver.
  app.post<{ Body: NouvelleCommande }>('/commandes', { schema: { body: COMMANDE } }, async (req, rep) => {
    const { cle, site: _piege, offreId, typeId: voulu, ...s } = req.body;
    const numero = numeroValable(s.telephone);
    await oublierEnvois(base);
    const { nouvelle, enregistree } = await transaction(base, async (c) => {
      // Deux fois le même envoi en même temps : le deuxième attend, puis retrouve la commande du premier.
      await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [cle]);
      const deja = await reponse(c, 'cle_envoi', cle);
      if (deja) return { nouvelle: null, enregistree: deja };
      let typeId = voulu;
      if (offreId !== null) {
        const offre = (await c.query<{ type: number; reste: number; arrivage: boolean }>('SELECT type_id AS type, stock AS reste, disponible_le IS NOT NULL AS arrivage FROM offre_publique WHERE id = $1', [offreId])).rows[0];
        if (!offre) throw new Refus(404, 'Cette offre n’existe plus.');
        if (offre.arrivage && s.quantite > offre.reste) throw new Refus(409, offre.reste ? `Il reste ${offre.reste} ${offre.reste > 1 ? 'poulets' : 'poulet'} à réserver sur cet arrivage.` : 'Cet arrivage est complet.', offre.reste);
        typeId = offre.type;
      }
      await verifierEnvois(c, req.ip, numero);
      const { id } = await creerCommande(c, { ...s, offreId, typeId }, 'SITE', null, cle);
      const r = (await reponse(c, 'id', id))!;
      await compterEnvoi(c, req.ip, numero);
      return { nouvelle: id, enregistree: r };
    });
    // Une fois la commande gardée, et sans faire attendre le client.
    if (nouvelle !== null) notifications.nouvelleDemande(nouvelle);
    return rep.code(201).send(enregistree);
  });

  app.post<ParId & { Body: NouvelleAttente }>('/offres/:id/attentes', { schema: { params: parId, body: ATTENTE } }, async (req, rep) => {
    const { nom, langue: l } = req.body, numero = numeroValable(req.body.telephone);
    await oublierEnvois(base);
    const neuve = await transaction(base, async (c) => {
      const offre = (await c.query<{ stock: number }>('SELECT stock FROM offre_publique WHERE id = $1', [req.params.id])).rows[0];
      if (!offre) throw new Refus(404, 'Cette offre n’existe plus.');
      if (offre.stock) throw new Refus(409, 'Ces poulets sont de retour : vous pouvez les commander.');
      await verifierEnvois(c, req.ip, numero);
      // Une seule demande en attente par numéro et par offre.
      const { rows } = await c.query<{ neuve: boolean }>(`INSERT INTO attente_retour (offre_id, nom, telephone, langue) VALUES ($1, $2, $3, $4)
        ON CONFLICT (offre_id, telephone) WHERE prevenu_le IS NULL DO UPDATE SET nom = excluded.nom, langue = excluded.langue RETURNING xmax = 0 AS neuve`, [req.params.id, nom.trim(), numero, l]);
      await compterEnvoi(c, req.ip, numero);
      return rows[0]!.neuve;
    });
    if (neuve) notifications.nouvelleAttente(Number(req.params.id));
    return rep.code(201).send({ enregistree: true });
  });
};

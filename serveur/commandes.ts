import type pg from 'pg';
import { calculer, devinerRegion, jourDakar, NOMS_STATUT, normaliserNumeroClient, peutPasserA, repartir, stockRetire, suivrePaiement, type Region, type Statut } from '../partage/metier.ts';
import type { CommandeEspace, Origine, PartEspace, SaisieCommande, Somme } from '../partage/modeles.ts';
import { memePoids } from '../partage/poids.ts';
import { NUMERO_REFUSE, Refus } from './refus.ts';
import { varier } from './stock.ts';

/** Une connexion simple ou une transaction : pour lire, les deux conviennent. */
type Lecteur = Pick<pg.PoolClient, 'query'>;
type Ligne = Record<string, unknown>;
type CommandeLue = Omit<CommandeEspace, 'total' | 'coutEleveurs' | 'marge' | 'avance' | 'quantiteRepartie' | 'repartitionComplete' | 'recu' | 'reste' | 'avanceManquante' | 'aRegler'>;

// Avant la confirmation, le prix de l'éleveur suit l'offre. Après, c'est celui copié dans la part.
const LISTE = `SELECT c.id, c.reference, c.client_id AS "clientId", coalesce(c.nom_donne, cl.nom) AS nom, cl.nom AS "nomClient", cl.telephone, cl.genre, c.origine, c.exemple,
  c.type_id AS "typeId", t.nom_fr AS "nomType", c.poids, c.quantite, c.pret_a_cuire AS "pretACuire", c.occasion, c.lieu, c.region, c.date_souhaitee AS "dateSouhaitee", c.statut,
  c.prix_vente AS "prixVente", c.livraison_client AS "livraisonClient", c.livraison_offerte AS "livraisonOfferte", c.frais_transport AS "fraisTransport", c.seuil_avance AS "seuilAvance",
  (SELECT o.disponible_le FROM offre o WHERE o.id = c.offre_demandee_id AND o.type_id = c.type_id AND o.retire_le IS NULL) AS "arrivageLe",
  c.cree_le AS "creeLe", c.confirmee_le AS "confirmeeLe", c.livree_le AS "livreeLe", c.annulee_le AS "annuleeLe", c.reservee_sur_id AS "reserveeSurId", c.version,
  coalesce((SELECT json_agg(json_build_object('offreId', p.offre_id, 'quantite', p.quantite, 'prixEleveur', CASE WHEN c.statut IN ('NOUVELLE','AVANCE_ATTENDUE','RESERVEE') THEN o.prix_eleveur ELSE p.prix_eleveur END,
    'eleveurId', e.id, 'nomEleveur', e.nom, 'zone', e.zone, 'typeId', o.type_id, 'nomType', ot.nom_fr, 'poids', o.poids) ORDER BY p.quantite DESC, p.offre_id)
    FROM commande_part p JOIN offre o ON o.id = p.offre_id JOIN eleveur e ON e.id = o.eleveur_id JOIN type_poulet ot ON ot.id = o.type_id WHERE p.commande_id = c.id), '[]') AS parts,
  coalesce((SELECT json_agg(json_build_object('id', s.id, 'montant', s.montant, 'nature', s.nature, 'moyen', s.moyen, 'recuLe', s.recu_le, 'barreeLe', s.annule_le, 'raison', s.raison) ORDER BY s.id)
    FROM encaissement s WHERE s.commande_id = c.id), '[]') AS sommes,
  coalesce((SELECT json_agg(json_build_object('id', r.id, 'montant', r.montant, 'note', r.note, 'faitLe', r.fait_le) ORDER BY r.id) FROM reglement_client r WHERE r.commande_id = c.id), '[]') AS reglements
  FROM commande c JOIN client cl ON cl.id = c.client_id LEFT JOIN type_poulet t ON t.id = c.type_id`;

/** Lit des commandes avec leurs comptes. `suite` est une condition écrite ici, jamais reçue du navigateur. */
export async function lireCommandes(c: Lecteur, suite: string, valeurs: unknown[] = []): Promise<CommandeEspace[]> {
  return (await c.query<CommandeLue>(`${LISTE} ${suite}`, valeurs)).rows.map((l) => {
    const compte = calculer({ ...l, prixVente: l.prixVente ?? 0 });
    return { ...l, ...compte, ...suivrePaiement(compte, l.statut, l.sommes.map((s: Somme) => ({ montant: s.montant, barree: s.barreeLe !== null })), l.reglements.reduce((t, r) => t + r.montant, 0)) };
  });
}
export const lireCommande = async (c: Lecteur, id: number): Promise<CommandeEspace | undefined> => (await lireCommandes(c, 'WHERE c.id = $1', [id]))[0];

/** Refuse un changement de statut que `peutPasserA` n'autorise pas. */
export function verifierPassage(commande: Pick<CommandeEspace, 'statut'>, vers: Statut): void {
  if (!peutPasserA(commande.statut, vers)) throw new Refus(409, `Cette commande est « ${NOMS_STATUT[commande.statut]} » : ce n’est plus possible.`);
}
export async function passer(c: pg.PoolClient, commande: Pick<CommandeEspace, 'id' | 'statut'>, vers: Statut): Promise<void> {
  verifierPassage(commande, vers);
  // Un arrivage ne garde plus rien pour une commande confirmée, annulée ou rouverte.
  await c.query(`UPDATE commande SET statut = $2::text, reservee_sur_id = CASE WHEN $2::text IN ('AVANCE_ATTENDUE','RESERVEE') THEN reservee_sur_id END WHERE id = $1`, [commande.id, vers]);
}

/** D'où viennent les poulets. Un arrivage pas encore confirmé n'est jamais proposé ; les exemples restent entre eux. */
export const POSSIBLES = `o.retire_le IS NULL AND o.disponible_le IS NULL AND o.stock > 0 AND o.exemple = $1`;

/** La répartition proposée. `memeType` : ne prend ni un autre type, ni un autre poids que celui du client, sans que Babacar le demande. */
export async function proposer(c: Lecteur, x: { quantite: number; typeId: number | null; offreId: number | null; poids: string | null; exemple: boolean }, memeType: boolean): Promise<{ parts: { offreId: number; quantite: number }[]; prix: number | null }> {
  if (x.typeId === null) return { parts: [], prix: null };
  // Réservé sur un arrivage : rien n'est pris dans le stock d'aujourd'hui, seul le prix est proposé.
  const arrivage = x.offreId === null ? undefined : (await c.query<{ prix: number }>('SELECT prix_vente AS prix FROM offre WHERE id = $1 AND type_id = $2 AND disponible_le IS NOT NULL AND retire_le IS NULL', [x.offreId, x.typeId])).rows[0];
  if (arrivage) return { parts: [], prix: arrivage.prix };
  const offres = (await c.query<{ offreId: number; typeId: number; disponible: number; prixEleveur: number; prixVente: number; poids: string | null }>(
    `SELECT o.id AS "offreId", o.type_id AS "typeId", o.stock AS disponible, o.prix_eleveur AS "prixEleveur", o.prix_vente AS "prixVente", o.poids FROM offre o WHERE ${POSSIBLES}`, [x.exemple])).rows
    .filter((o) => !memeType || (o.typeId === x.typeId && (x.poids === null || memePoids(o.poids, x.poids))));
  // L'offre choisie par le client d'abord, si elle suffit.
  const choisie = offres.find((o) => o.offreId === x.offreId && o.typeId === x.typeId && o.disponible >= x.quantite);
  const parts = repartir(x.quantite, x.typeId, choisie ? [choisie] : offres, x.poids);
  const prix = Math.max(0, ...parts.map((p) => offres.find((o) => o.offreId === p.offreId)!.prixVente));
  return { parts, prix: prix || null };
}

/** `arrivageId` : l'arrivage qui garde les poulets de cette commande, le seul qu'une part peut prendre. */
export async function ecrireParts(c: pg.PoolClient, commande: { id: number; exemple: boolean }, parts: readonly { offreId: number; quantite: number }[], arrivageId: number | null = null): Promise<void> {
  const voulues = parts.filter((p) => p.quantite > 0).sort((a, b) => a.offreId - b.offreId);
  if (new Set(voulues.map((p) => p.offreId)).size !== voulues.length) throw new Refus(400, 'Le même stock est choisi deux fois.');
  await c.query('DELETE FROM commande_part WHERE commande_id = $1', [commande.id]);
  for (const p of voulues) {
    const r = await c.query(`INSERT INTO commande_part (commande_id, offre_id, quantite, prix_eleveur)
      SELECT $1, o.id, $3, o.prix_eleveur FROM offre o WHERE o.id = $2 AND o.retire_le IS NULL AND (o.disponible_le IS NULL OR o.id = $5) AND o.exemple = $4`, [commande.id, p.offreId, p.quantite, commande.exemple, arrivageId]);
    if (!r.rowCount) throw new Refus(409, 'Un des stocks choisis n’est plus disponible.');
  }
}

export const verifierDate = (j: string): void => {
  const d = new Date(`${j}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== j) throw new Refus(400, 'Cette date n’existe pas.');
  if (j < jourDakar()) throw new Refus(400, 'Cette date est déjà passée.');
};

/**
 * La seule façon de créer une commande : le site et Babacar passent par ici, avec les mêmes règles.
 * `referenceExemple` : seulement pour « npm run demo ». L'exemple ne prend pas de vrai numéro VL-.
 * `cleEnvoi` : seulement pour le site. Le même envoi reçu deux fois ne crée pas deux commandes.
 * Le client est reconnu par son numéro. Deux commandes en même temps ne créent pas deux fiches.
 */
export async function creerCommande(c: pg.PoolClient, s: SaisieCommande, origine: Origine, referenceExemple: string | null = null, cleEnvoi: string | null = null): Promise<{ id: number; nouveauClient: number | null }> {
  const exemple = referenceExemple !== null;
  const telephone = normaliserNumeroClient(s.telephone);
  if (!telephone) throw new Refus(400, NUMERO_REFUSE);
  if (s.dateSouhaitee) verifierDate(s.dateSouhaitee);
  if (s.typeId !== null && !(await c.query('SELECT 1 FROM type_poulet WHERE id = $1 AND retire_le IS NULL', [s.typeId])).rowCount) throw new Refus(400, 'Choisissez un type de poulet.');
  const nom = s.nom.trim(), lieu = s.lieu.trim(), region = devinerRegion(lieu);
  // Une fiche déjà connue garde son nom. Une fiche d'exemple devient vraie dès qu'une vraie commande arrive.
  const client = (await c.query<{ id: number; nouveau: boolean }>(`INSERT INTO client (nom, telephone, genre, exemple) VALUES ($1, $2, $3, $4)
    ON CONFLICT (telephone) DO UPDATE SET
      nom = CASE WHEN client.exemple AND NOT excluded.exemple THEN excluded.nom ELSE client.nom END,
      genre = CASE WHEN client.exemple AND NOT excluded.exemple THEN excluded.genre ELSE client.genre END,
      exemple = client.exemple AND excluded.exemple
    RETURNING id, xmax = 0 AS nouveau`, [nom, telephone, s.genre, exemple])).rows[0]!;
  // Le poids du lot choisi est copié : il ne bouge plus dans cette commande.
  const poids = s.offreId === null ? null : (await c.query<{ poids: string | null }>('SELECT poids FROM offre WHERE id = $1 AND type_id = $2', [s.offreId, s.typeId])).rows[0]?.poids ?? null;
  const { parts, prix } = await proposer(c, { ...s, poids, exemple }, true);
  const id = (await c.query<{ id: number }>(`INSERT INTO commande (client_id, nom_donne, genre_donne, type_id, offre_demandee_id, quantite, pret_a_cuire, lieu, region, date_souhaitee, langue, prix_vente, origine, exemple, reference, cle_envoi, seuil_avance, occasion, poids)
    SELECT $1, $2, $16, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, coalesce($14, nouvelle_reference()), $15, r.seuil_avance, $17, $18 FROM reglage r RETURNING id`,
  [client.id, nom, s.typeId, s.offreId, s.quantite, s.pretACuire, lieu, region, s.dateSouhaitee, s.langue, prix, origine, exemple, referenceExemple, cleEnvoi, s.genre, s.occasion ?? null, poids])).rows[0]!.id;
  await ecrireParts(c, { id, exemple }, parts);
  return { id, nouveauClient: client.nouveau ? client.id : null };
}

/** Verrouille les stocks choisis, toujours dans le même ordre, et dit ce qui empêche de les retirer. */
export async function problemeDeStock(c: pg.PoolClient, commande: CommandeEspace): Promise<string | null> {
  if (!commande.repartitionComplete) return 'Répartissez d’abord tous les poulets entre les éleveurs.';
  const stocks = new Map((await c.query<{ id: number; stock: number; arrivage: boolean }>(
    // Un arrivage donne ses poulets seulement une fois comptés, et seulement à ceux qui y ont réservé.
    'SELECT id, stock, disponible_le IS NOT NULL AND (compte_le IS NULL OR id IS DISTINCT FROM $2) AS arrivage FROM offre WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE', [commande.parts.map((p) => p.offreId), commande.reserveeSurId])).rows.map((o) => [o.id, o]));
  const manque = commande.parts.find((p: PartEspace) => { const o = stocks.get(p.offreId); return !o || o.arrivage || o.stock < p.quantite; });
  if (!manque) return null;
  const { stock = 0, arrivage = false } = stocks.get(manque.offreId) ?? {};
  return `Il n’y a plus assez de poulets chez ${manque.nomEleveur} : il en faut ${manque.quantite}, il en reste ${arrivage ? 0 : stock}. Changez la répartition.`;
}

/** Retire le stock de chaque part, copie le prix de l'éleveur et confirme. Rend la phrase du problème si les poulets manquent, sans rien changer. */
export async function confirmer(c: pg.PoolClient, commande: CommandeEspace): Promise<string | null> {
  verifierPassage(commande, 'CONFIRMEE');
  const probleme = await problemeDeStock(c, commande);
  if (probleme) return probleme;
  await c.query('UPDATE commande_part p SET prix_eleveur = o.prix_eleveur FROM offre o WHERE o.id = p.offre_id AND p.commande_id = $1', [commande.id]);
  await deplacer(c, commande.id, commande.parts, -1);
  await passer(c, commande, 'CONFIRMEE');
  await c.query('UPDATE commande SET confirmee_le = now() WHERE id = $1', [commande.id]);
  return null;
}
/** -1 : la commande prend les poulets. 1 : elle les remet. */
export async function deplacer(c: pg.PoolClient, commandeId: number, parts: readonly { offreId: number; quantite: number }[], sens: 1 | -1): Promise<void> {
  for (const p of [...parts].sort((a, b) => a.offreId - b.offreId)) await varier(c, p.offreId, sens * p.quantite, sens < 0 ? 'COMMANDE' : 'ANNULATION', commandeId);
}

/** Tout ce qu'une action peut changer dans une commande. Verrouille la commande. */
export interface Photo extends Ligne {
  commande: Ligne & { id: number; version: number; statut: Statut; region: Region; reservee_sur_id: number | null };
  parts: { offre_id: number; quantite: number; prix_eleveur: number }[]; sommes: { id: number; annule_le: string | null; raison: string | null }[]; reglements: number[];
}
export async function photographier(c: pg.PoolClient, ids: readonly number[]): Promise<Photo[]> {
  await c.query('SELECT 1 FROM commande WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE', [ids]);
  return (await c.query<Photo>(`SELECT to_jsonb(c) AS commande,
    coalesce((SELECT jsonb_agg(jsonb_build_object('offre_id', p.offre_id, 'quantite', p.quantite, 'prix_eleveur', p.prix_eleveur) ORDER BY p.offre_id) FROM commande_part p WHERE p.commande_id = c.id), '[]') AS parts,
    coalesce((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'annule_le', s.annule_le, 'raison', s.raison) ORDER BY s.id) FROM encaissement s WHERE s.commande_id = c.id), '[]') AS sommes,
    coalesce((SELECT jsonb_agg(r.id ORDER BY r.id) FROM reglement_client r WHERE r.commande_id = c.id), '[]') AS reglements
    FROM commande c WHERE c.id = ANY($1::bigint[]) ORDER BY c.id`, [ids])).rows;
}

const CHAMPS = ['type_id', 'poids', 'quantite', 'pret_a_cuire', 'lieu', 'region', 'date_souhaitee', 'statut', 'prix_vente', 'livraison_client', 'livraison_offerte', 'frais_transport',
  'confirmee_le', 'livree_le', 'annulee_le', 'reservee_sur_id'] as const;

/** « Annuler » : remet la commande comme avant, avec le stock. Une somme notée est barrée, pas effacée. */
export async function revenirCommande(c: pg.PoolClient, id: number, avant: Photo, apres: Photo): Promise<void> {
  const [actuel] = await photographier(c, [id]);
  if (!actuel || actuel.commande.version !== apres.commande.version) throw new Refus(409, 'Ça a encore changé depuis. Corrigez à la main.');
  const pris = stockRetire(apres.commande.statut), avantPris = stockRetire(avant.commande.statut);
  const enParts = (p: Photo): { offreId: number; quantite: number }[] => p.parts.map((x) => ({ offreId: x.offre_id, quantite: x.quantite }));
  if (pris && !avantPris) await deplacer(c, id, enParts(apres), 1);
  if (!pris && avantPris) await deplacer(c, id, enParts(avant), -1);
  for (const s of apres.sommes) {
    const ancienne = avant.sommes.find((x) => x.id === s.id);
    if (!ancienne) await c.query(`UPDATE encaissement SET annule_le = now(), raison = 'Annulée juste après' WHERE id = $1`, [s.id]);
    else if (ancienne.annule_le !== s.annule_le) await c.query('UPDATE encaissement SET annule_le = $2, raison = $3 WHERE id = $1', [s.id, ancienne.annule_le, ancienne.raison]);
  }
  await c.query('DELETE FROM reglement_client WHERE commande_id = $1 AND NOT id = ANY($2::bigint[])', [id, avant.reglements]);
  await c.query(`UPDATE commande SET ${CHAMPS.map((n, i) => `${n} = $${i + 2}`).join(', ')}, version = version + 1 WHERE id = $1`, [id, ...CHAMPS.map((n) => avant.commande[n])]);
  await c.query('DELETE FROM commande_part WHERE commande_id = $1', [id]);
  for (const p of avant.parts) await c.query('INSERT INTO commande_part (commande_id, offre_id, quantite, prix_eleveur) VALUES ($1, $2, $3, $4)', [id, p.offre_id, p.quantite, p.prix_eleveur]);
}

/** « Annuler » un ajout : la commande disparaît, et la fiche du client aussi si elle venait d'être créée. */
export async function retirerAjout(c: pg.PoolClient, id: number, version: number, nouveauClient: number | null): Promise<void> {
  const r = await c.query('DELETE FROM commande WHERE id = $1 AND version = $2', [id, version]);
  if (!r.rowCount) throw new Refus(409, 'Cette commande a déjà changé. Ouvrez-la pour l’annuler.');
  if (nouveauClient) await c.query('DELETE FROM client cl WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM commande WHERE client_id = cl.id)', [nouveauClient]);
}


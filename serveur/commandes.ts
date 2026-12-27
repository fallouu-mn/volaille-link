import type pg from 'pg';
import { calculer, devinerRegion, jourDakar, manquePourPrix, NOMS_STATUT, normaliserNumeroClient, peutPasserA, repartir, stockRetire, suivrePaiement, type Region, type Statut } from '../partage/metier.ts';
import type { CommandeEspace, Origine, PartEspace, SaisieCommande, Somme } from '../partage/modeles.ts';
import { Refus } from './refus.ts';
import { varier } from './stock.ts';

/** Une connexion simple ou une transaction : pour lire, les deux conviennent. */
type Lecteur = Pick<pg.PoolClient, 'query'>;
type Ligne = Record<string, unknown>;
type CommandeLue = Omit<CommandeEspace, 'total' | 'coutEleveurs' | 'marge' | 'avance' | 'quantiteRepartie' | 'repartitionComplete' | 'recu' | 'reste' | 'avanceManquante' | 'aRendre'>;

// Avant la confirmation, le prix de l'éleveur suit l'offre. Après, c'est celui copié dans la part.
const LISTE = `SELECT c.id, c.reference, c.client_id AS "clientId", coalesce(c.nom_donne, cl.nom) AS nom, cl.nom AS "nomClient", cl.telephone, cl.genre, c.origine, c.exemple,
  c.type_id AS "typeId", t.nom_fr AS "nomType", c.quantite, c.pret_a_cuire AS "pretACuire", c.lieu, c.region, c.date_souhaitee AS "dateSouhaitee", c.statut,
  c.prix_vente AS "prixVente", c.livraison_client AS "livraisonClient", c.livraison_offerte AS "livraisonOfferte", c.frais_transport AS "fraisTransport", c.seuil_avance AS "seuilAvance",
  (SELECT o.disponible_le FROM offre o WHERE o.id = c.offre_demandee_id AND o.type_id = c.type_id) AS "arrivageLe",
  c.cree_le AS "creeLe", c.confirmee_le AS "confirmeeLe", c.livree_le AS "livreeLe", c.annulee_le AS "annuleeLe", c.avance_rendue_le AS "avanceRendueLe", c.version,
  coalesce((SELECT json_agg(json_build_object('offreId', p.offre_id, 'quantite', p.quantite, 'prixEleveur', CASE WHEN c.statut IN ('NOUVELLE','AVANCE_ATTENDUE') THEN o.prix_eleveur ELSE p.prix_eleveur END,
    'eleveurId', e.id, 'nomEleveur', e.nom, 'zone', e.zone, 'typeId', o.type_id, 'nomType', ot.nom_fr) ORDER BY p.quantite DESC, p.offre_id)
    FROM commande_part p JOIN offre o ON o.id = p.offre_id JOIN eleveur e ON e.id = o.eleveur_id JOIN type_poulet ot ON ot.id = o.type_id WHERE p.commande_id = c.id), '[]') AS parts,
  coalesce((SELECT json_agg(json_build_object('id', s.id, 'montant', s.montant, 'nature', s.nature, 'moyen', s.moyen, 'recuLe', s.recu_le, 'barreeLe', s.annule_le, 'raison', s.raison) ORDER BY s.id)
    FROM encaissement s WHERE s.commande_id = c.id), '[]') AS sommes
  FROM commande c JOIN client cl ON cl.id = c.client_id LEFT JOIN type_poulet t ON t.id = c.type_id`;

/** Lit des commandes avec leurs comptes. `suite` est une condition écrite ici, jamais reçue du navigateur. */
export async function lireCommandes(c: Lecteur, suite: string, valeurs: unknown[] = []): Promise<CommandeEspace[]> {
  return (await c.query<CommandeLue>(`${LISTE} ${suite}`, valeurs)).rows.map((l) => {
    const compte = calculer({ ...l, prixVente: l.prixVente ?? 0 });
    return { ...l, ...compte, ...suivrePaiement(compte, l.statut, l.sommes.map((s: Somme) => ({ montant: s.montant, barree: s.barreeLe !== null })), l.avanceRendueLe !== null) };
  });
}
export const lireCommande = async (c: Lecteur, id: number): Promise<CommandeEspace | undefined> => (await lireCommandes(c, 'WHERE c.id = $1', [id]))[0];

/** Refuse un changement de statut que `peutPasserA` n'autorise pas. */
export function verifierPassage(commande: Pick<CommandeEspace, 'statut'>, vers: Statut): void {
  if (!peutPasserA(commande.statut, vers)) throw new Refus(409, `Cette commande est « ${NOMS_STATUT[commande.statut]} » : ce n’est plus possible.`);
}
export async function passer(c: pg.PoolClient, commande: Pick<CommandeEspace, 'id' | 'statut'>, vers: Statut): Promise<void> {
  verifierPassage(commande, vers);
  await c.query('UPDATE commande SET statut = $2 WHERE id = $1', [commande.id, vers]);
}

/** D'où viennent les poulets. Un arrivage pas encore confirmé n'est jamais proposé ; les exemples restent entre eux. */
export const POSSIBLES = `o.disponible_le IS NULL AND o.stock > 0 AND o.exemple = $1`;

/** La répartition proposée. `memeType` : ne prend pas d'autre type sans que Babacar le demande. */
export async function proposer(c: Lecteur, x: { quantite: number; typeId: number | null; offreId: number | null; exemple: boolean }, memeType: boolean): Promise<{ parts: { offreId: number; quantite: number }[]; prix: number | null }> {
  if (x.typeId === null) return { parts: [], prix: null };
  // Réservé sur un arrivage : rien n'est pris dans le stock d'aujourd'hui, seul le prix est proposé.
  const arrivage = x.offreId === null ? undefined : (await c.query<{ prix: number }>('SELECT prix_vente AS prix FROM offre WHERE id = $1 AND type_id = $2 AND disponible_le IS NOT NULL', [x.offreId, x.typeId])).rows[0];
  if (arrivage) return { parts: [], prix: arrivage.prix };
  const offres = (await c.query<{ offreId: number; typeId: number; disponible: number; prixEleveur: number; prixVente: number }>(
    `SELECT o.id AS "offreId", o.type_id AS "typeId", o.stock AS disponible, o.prix_eleveur AS "prixEleveur", o.prix_vente AS "prixVente" FROM offre o WHERE ${POSSIBLES}`, [x.exemple])).rows
    .filter((o) => !memeType || o.typeId === x.typeId);
  // L'offre choisie par le client d'abord, si elle suffit.
  const choisie = offres.find((o) => o.offreId === x.offreId && o.typeId === x.typeId && o.disponible >= x.quantite);
  const parts = repartir(x.quantite, x.typeId, choisie ? [choisie] : offres);
  const prix = Math.max(0, ...parts.map((p) => offres.find((o) => o.offreId === p.offreId)!.prixVente));
  return { parts, prix: prix || null };
}

export async function ecrireParts(c: pg.PoolClient, commande: { id: number; exemple: boolean }, parts: readonly { offreId: number; quantite: number }[]): Promise<void> {
  const voulues = parts.filter((p) => p.quantite > 0).sort((a, b) => a.offreId - b.offreId);
  if (new Set(voulues.map((p) => p.offreId)).size !== voulues.length) throw new Refus(400, 'Le même stock est choisi deux fois.');
  await c.query('DELETE FROM commande_part WHERE commande_id = $1', [commande.id]);
  for (const p of voulues) {
    const r = await c.query(`INSERT INTO commande_part (commande_id, offre_id, quantite, prix_eleveur)
      SELECT $1, o.id, $3, o.prix_eleveur FROM offre o WHERE o.id = $2 AND o.disponible_le IS NULL AND o.exemple = $4`, [commande.id, p.offreId, p.quantite, commande.exemple]);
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
  if (!telephone) throw new Refus(400, 'Ce numéro ne va pas. Exemples : 77 000 00 00, 33 800 00 00, ou +33 6 00 00 00 00 pour l’étranger.');
  if (s.dateSouhaitee) verifierDate(s.dateSouhaitee);
  if (s.typeId !== null && !(await c.query('SELECT 1 FROM type_poulet WHERE id = $1', [s.typeId])).rowCount) throw new Refus(400, 'Choisissez un type de poulet.');
  const nom = s.nom.trim(), lieu = s.lieu.trim(), region = devinerRegion(lieu);
  // Une fiche déjà connue garde son nom. Une fiche d'exemple devient vraie dès qu'une vraie commande arrive.
  const client = (await c.query<{ id: number; nouveau: boolean }>(`INSERT INTO client (nom, telephone, genre, exemple) VALUES ($1, $2, $3, $4)
    ON CONFLICT (telephone) DO UPDATE SET
      nom = CASE WHEN client.exemple AND NOT excluded.exemple THEN excluded.nom ELSE client.nom END,
      genre = CASE WHEN client.exemple AND NOT excluded.exemple THEN excluded.genre ELSE client.genre END,
      exemple = client.exemple AND excluded.exemple
    RETURNING id, xmax = 0 AS nouveau`, [nom, telephone, s.genre, exemple])).rows[0]!;
  const { parts, prix } = await proposer(c, { ...s, exemple }, true);
  const id = (await c.query<{ id: number }>(`INSERT INTO commande (client_id, nom_donne, type_id, offre_demandee_id, quantite, pret_a_cuire, lieu, region, date_souhaitee, langue, prix_vente, origine, exemple, reference, cle_envoi, seuil_avance)
    SELECT $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, coalesce($14, nouvelle_reference()), $15, r.seuil_avance FROM reglage r RETURNING id`,
  [client.id, nom, s.typeId, s.offreId, s.quantite, s.pretACuire, lieu, region, s.dateSouhaitee, s.langue, prix, origine, exemple, referenceExemple, cleEnvoi])).rows[0]!.id;
  await ecrireParts(c, { id, exemple }, parts);
  return { id, nouveauClient: client.nouveau ? client.id : null };
}

/** Verrouille les stocks choisis, toujours dans le même ordre, et dit ce qui empêche de les retirer. */
async function problemeDeStock(c: pg.PoolClient, commande: CommandeEspace): Promise<string | null> {
  if (!commande.repartitionComplete) return 'Répartissez d’abord tous les poulets entre les éleveurs.';
  const stocks = new Map((await c.query<{ id: number; stock: number; arrivage: boolean }>(
    'SELECT id, stock, disponible_le IS NOT NULL AS arrivage FROM offre WHERE id = ANY($1::bigint[]) ORDER BY id FOR UPDATE', [commande.parts.map((p) => p.offreId)])).rows.map((o) => [o.id, o]));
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

/** « Le client accepte » : attend l'avance si elle est demandée, sinon confirme et retire le stock. */
export async function accepter(c: pg.PoolClient, commande: CommandeEspace): Promise<void> {
  const vers = commande.avance > 0 ? 'AVANCE_ATTENDUE' : 'CONFIRMEE';
  if (commande.statut !== 'NOUVELLE') throw new Refus(409, `Cette commande est déjà « ${NOMS_STATUT[commande.statut]} ».`);
  verifierPassage(commande, vers);
  const probleme = manquePourPrix(commande) ?? (vers === 'CONFIRMEE' ? await confirmer(c, commande) : await problemeDeStock(c, commande));
  if (probleme) throw new Refus(409, probleme);
  if (vers === 'AVANCE_ATTENDUE') await passer(c, commande, vers);
}

/** Tout ce qu'une action peut changer dans une commande. Verrouille la commande. */
export interface Photo extends Ligne { commande: Ligne & { version: number; statut: Statut; region: Region }; parts: { offre_id: number; quantite: number; prix_eleveur: number }[]; sommes: { id: number; annule_le: string | null; raison: string | null }[] }
export async function photographier(c: pg.PoolClient, id: number): Promise<Photo | undefined> {
  const commande = (await c.query<{ l: Photo['commande'] }>('SELECT to_jsonb(c) AS l FROM commande c WHERE id = $1 FOR UPDATE', [id])).rows[0]?.l;
  if (!commande) return undefined;
  const parts = (await c.query<Photo['parts'][number]>('SELECT offre_id, quantite, prix_eleveur FROM commande_part WHERE commande_id = $1 ORDER BY offre_id', [id])).rows;
  const sommes = (await c.query<{ l: Photo['sommes'][number] }>(`SELECT jsonb_build_object('id', id, 'annule_le', annule_le, 'raison', raison) AS l FROM encaissement WHERE commande_id = $1 ORDER BY id`, [id])).rows.map((r) => r.l);
  return { commande, parts, sommes };
}

const CHAMPS = ['type_id', 'quantite', 'pret_a_cuire', 'lieu', 'region', 'date_souhaitee', 'statut', 'prix_vente', 'livraison_client', 'livraison_offerte', 'frais_transport',
  'confirmee_le', 'livree_le', 'annulee_le', 'avance_rendue_le'] as const;

/** « Annuler » : remet la commande comme avant, avec le stock. Une somme notée est barrée, pas effacée. */
export async function revenirCommande(c: pg.PoolClient, id: number, avant: Photo, apres: Photo): Promise<void> {
  const actuel = await photographier(c, id);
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


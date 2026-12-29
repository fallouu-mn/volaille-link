import type pg from 'pg';
import { jourDakar, manquePourPrix, NOMS_STATUT, resteAReserver, type Statut } from '../partage/metier.ts';
import type { CommandeEspace } from '../partage/modeles.ts';
import { confirmer, ecrireParts, passer, problemeDeStock, verifierPassage } from './commandes.ts';
import { Refus } from './refus.ts';
import { varier } from './stock.ts';

/*
 * Un arrivage passe par trois moments :
 *   attendu : disponible_le rempli, compte_le vide. Les réservations acceptées gardent des poulets, le stock ne bouge pas.
 *   compté  : les deux remplis. Babacar règle les réservations une par une, rien n'est en vente.
 *   en vente : disponible_le vide. C'est un stock ordinaire.
 */
interface Arrivage { id: number; type_id: number; exemple: boolean; stock: number; disponible_le: string | null; compte_le: Date | null; arrives: number | null; gardes: number }

/** Verrouille l'arrivage et compte ce qu'il garde déjà. Deux acceptations en même temps passent l'une après l'autre. */
export async function lireArrivage(c: pg.PoolClient, offreId: number): Promise<Arrivage | undefined> {
  const o = (await c.query<Omit<Arrivage, 'gardes'>>('SELECT id, type_id, exemple, stock, disponible_le, compte_le, arrives FROM offre WHERE id = $1 FOR UPDATE', [offreId])).rows[0];
  // Relu après le verrou : l'acceptation qui vient de passer est comptée.
  return o && { ...o, gardes: (await c.query<{ n: number }>('SELECT coalesce(sum(quantite), 0) AS n FROM commande WHERE reservee_sur_id = $1', [offreId])).rows[0]!.n };
}

/**
 * À appeler après chaque changement qui touche un arrivage. Vérifie que les réservations ne dépassent jamais ce qui est annoncé,
 * met les poulets en vente quand la dernière réservation est réglée, et rouvre le règlement si un « Annuler » en ramène une.
 */
export async function suivreArrivage(c: pg.PoolClient, offreId: number): Promise<void> {
  const o = await lireArrivage(c, offreId);
  if (!o) return;
  if (!o.compte_le) {
    if (o.gardes > o.stock) throw new Refus(409, `Impossible : ${o.gardes} poulets de cet arrivage sont déjà réservés, et ${o.stock} sont annoncés. Réduisez ou annulez d’abord des réservations.`);
    return;
  }
  // Rien n'est arrivé : Babacar peut encore donner une nouvelle date, c'est lui qui termine.
  if (o.disponible_le && !o.gardes && o.arrives) await mettreEnVente(c, offreId);
  if (!o.disponible_le && o.gardes) await c.query('UPDATE offre SET disponible_le = prevus_le, version = version + 1 WHERE id = $1', [offreId]);
}
export const mettreEnVente = (c: pg.PoolClient, offreId: number) => c.query('UPDATE offre SET disponible_le = NULL, stock_verifie_le = now(), version = version + 1 WHERE id = $1', [offreId]);

/** L'arrivage choisi par le client, s'il n'est pas encore réglé et si Babacar n'a pas pris les poulets ailleurs. */
const arrivageChoisi = async (c: pg.PoolClient, commande: CommandeEspace): Promise<number | null> => (commande.parts.length ? null
  : (await c.query<{ id: number }>(`SELECT o.id FROM commande c JOIN offre o ON o.id = c.offre_demandee_id AND o.type_id = c.type_id
    WHERE c.id = $1 AND o.retire_le IS NULL AND o.disponible_le IS NOT NULL`, [commande.id])).rows[0]?.id ?? null);

/** « Le client accepte » : attend l'avance si elle est demandée, sinon confirme et retire le stock. Sur un arrivage, garde les poulets sans toucher au stock. */
export async function accepter(c: pg.PoolClient, commande: CommandeEspace): Promise<void> {
  if (commande.statut !== 'NOUVELLE') throw new Refus(409, `Cette commande est déjà « ${NOMS_STATUT[commande.statut]} ».`);
  const manque = manquePourPrix(commande);
  if (manque) throw new Refus(409, manque);
  const arrivageId = await arrivageChoisi(c, commande);
  if (arrivageId !== null) return reserver(c, commande, arrivageId);
  const vers: Statut = commande.avance > 0 ? 'AVANCE_ATTENDUE' : 'CONFIRMEE';
  verifierPassage(commande, vers);
  const probleme = vers === 'CONFIRMEE' ? await confirmer(c, commande) : await problemeDeStock(c, commande);
  if (probleme) throw new Refus(409, probleme);
  if (vers === 'AVANCE_ATTENDUE') await passer(c, commande, vers);
}

async function reserver(c: pg.PoolClient, commande: CommandeEspace, arrivageId: number): Promise<void> {
  const o = (await lireArrivage(c, arrivageId))!;
  if (o.compte_le) throw new Refus(409, 'Cet arrivage est compté. Réglez d’abord les réservations déjà acceptées, dans « Stocks ».');
  if (o.exemple !== commande.exemple) throw new Refus(409, 'Un exemple et une vraie commande ne se mélangent pas.');
  const reste = resteAReserver(o.stock, o.gardes);
  if (commande.quantite > reste) throw new Refus(409, `Il reste ${reste} ${reste > 1 ? 'poulets' : 'poulet'} à réserver sur cet arrivage, et il en faut ${commande.quantite}. Changez le nombre, ou choisissez d’autres éleveurs.`);
  await ecrireParts(c, commande, [{ offreId: arrivageId, quantite: commande.quantite }], arrivageId);
  await c.query(`UPDATE commande SET statut = $2, reservee_sur_id = $3 WHERE id = $1`, [commande.id, commande.avance > 0 ? 'AVANCE_ATTENDUE' : 'RESERVEE', arrivageId]);
}

/**
 * L'avance d'une réservation est complète. Avant l'arrivée : « Réservée ». Après, s'il y a assez de poulets pour tous ceux
 * qui attendent encore, elle est confirmée tout de suite ; sinon c'est Babacar qui choisit qui est servi.
 */
export async function avanceComplete(c: pg.PoolClient, commande: CommandeEspace): Promise<string | null> {
  if (commande.reserveeSurId === null) return confirmer(c, commande);
  const o = (await lireArrivage(c, commande.reserveeSurId))!;
  if (o.compte_le && o.stock >= o.gardes) return confirmer(c, commande);
  await passer(c, commande, 'RESERVEE');
  return null;
}

/** L'arrivage compté qui garde cette commande. Sans lui, il n'y a rien à décider. */
async function compte(c: pg.PoolClient, commande: CommandeEspace): Promise<Arrivage> {
  const o = commande.reserveeSurId === null ? undefined : await lireArrivage(c, commande.reserveeSurId);
  if (!o) throw new Refus(409, `Cette commande est « ${NOMS_STATUT[commande.statut]} » : elle n’attend pas d’arrivage.`);
  if (!o.compte_le) throw new Refus(409, 'Ces poulets ne sont pas encore arrivés. Comptez-les d’abord dans « Stocks ».');
  return o;
}
const verifierPayee = (commande: CommandeEspace): void => {
  if (commande.statut !== 'RESERVEE') throw new Refus(409, 'L’avance n’est pas complète : notez-la d’abord, ou choisissez « Attendre son avance ».');
};

/** « Donner ses poulets » : la commande est confirmée et le stock baisse. */
export async function servir(c: pg.PoolClient, commande: CommandeEspace): Promise<void> {
  const o = await compte(c, commande);
  verifierPayee(commande);
  if (o.stock < commande.quantite) throw new Refus(409, `Il reste ${o.stock} poulets de cet arrivage, et il en faut ${commande.quantite}. Réduisez, ou complétez chez un autre éleveur.`);
  const probleme = await confirmer(c, commande);
  if (probleme) throw new Refus(409, probleme);
}

/** Moins de poulets que prévu pour ce client. L'argent déjà reçu reste compté : ce qui dépasse le nouveau total est « à régler ». */
export async function reduire(c: pg.PoolClient, commande: CommandeEspace, quantite: number, relire: () => Promise<CommandeEspace>): Promise<void> {
  if (commande.reserveeSurId === null) throw new Refus(409, 'Seule une réservation sur un arrivage peut être réduite.');
  if (quantite >= commande.quantite) throw new Refus(400, `Écrivez un nombre plus petit que ${commande.quantite}.`);
  const o = (await lireArrivage(c, commande.reserveeSurId))!;
  if (o.compte_le && quantite > o.stock) throw new Refus(409, `Il reste ${o.stock} poulets de cet arrivage.`);
  await c.query('UPDATE commande SET quantite = $2 WHERE id = $1', [commande.id, quantite]);
  await ecrireParts(c, commande, [{ offreId: o.id, quantite }], o.id);
  let suite = await relire();
  // L'avance suit le nouveau total : l'argent déjà reçu peut maintenant suffire.
  if (suite.statut === 'AVANCE_ATTENDUE' && !suite.avanceManquante) { await passer(c, suite, 'RESERVEE'); suite = await relire(); }
  if (o.compte_le && suite.statut === 'RESERVEE') await servir(c, suite);
}

/** Une partie, ou tout, vient d'autres éleveurs. */
export async function completer(c: pg.PoolClient, commande: CommandeEspace, parts: readonly { offreId: number; quantite: number }[], relire: () => Promise<CommandeEspace>): Promise<void> {
  const o = await compte(c, commande);
  verifierPayee(commande);
  await ecrireParts(c, commande, parts, o.id);
  const probleme = await confirmer(c, await relire());
  if (probleme) throw new Refus(409, probleme);
}

/** « Attendre son avance » : la commande reste ouverte, mais ses poulets ne sont plus gardés. */
export async function nePlusGarder(c: pg.PoolClient, commande: CommandeEspace): Promise<void> {
  await compte(c, commande);
  if (commande.statut !== 'AVANCE_ATTENDUE') throw new Refus(409, 'Son avance est déjà reçue : donnez-lui ses poulets, réduisez ou annulez.');
  await c.query('UPDATE commande SET reservee_sur_id = NULL WHERE id = $1', [commande.id]);
  await ecrireParts(c, commande, []);
}

/** Le jour où l'argent a été reçu. Aujourd'hui garde l'heure exacte ; un jour passé est noté à midi. */
export function momentRecu(jour: string | undefined): Date {
  const maintenant = new Date();
  if (jour === undefined || jour === jourDakar(maintenant)) return maintenant;
  const d = new Date(`${jour}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || jourDakar(d) !== jour) throw new Refus(400, 'Cette date n’existe pas.');
  if (d > maintenant) throw new Refus(400, 'Cette date n’est pas encore arrivée.');
  return d;
}

/**
 * Les poulets d'un arrivage sont comptés. S'il y en a assez pour toutes les réservations, celles qui sont payées sont confirmées d'un coup :
 * c'est le seul moment où leur stock baisse. S'il en manque, aucune n'est servie toute seule. Rend le nombre de commandes confirmées.
 */
export async function confirmerPayees(c: pg.PoolClient, offreId: number, ids: readonly number[]): Promise<number> {
  const o = (await lireArrivage(c, offreId))!;
  if (o.stock < o.gardes || !ids.length) return 0;
  const l = (await c.query<{ id: number; quantite: number }>(`UPDATE commande SET statut = 'CONFIRMEE', reservee_sur_id = NULL, confirmee_le = now(), version = version + 1
    WHERE id = ANY($1::bigint[]) AND statut = 'RESERVEE' AND reservee_sur_id = $2 RETURNING id, quantite`, [ids, offreId])).rows;
  await c.query('UPDATE commande_part p SET prix_eleveur = o.prix_eleveur FROM offre o WHERE o.id = p.offre_id AND p.commande_id = ANY($1::bigint[])', [l.map((x) => x.id)]);
  for (const x of l) await varier(c, offreId, -x.quantite, 'COMMANDE', x.id);
  return l.length;
}

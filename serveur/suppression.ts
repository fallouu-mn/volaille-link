import type { FastifyPluginAsync } from 'fastify';
import type pg from 'pg';
import { NOMS_STATUT, poulets } from '../partage/metier.ts';
import type { AvantSuppression, Fait } from '../partage/modeles.ts';
import { transaction, unParUn, type Base } from './base.ts';
import { deplacer, lireCommande } from './commandes.ts';
import { parId, Refus } from './refus.ts';
import { suivreArrivage } from './reservations.ts';

/*
 * « Supprimer », une seule règle : ce qui n'a jamais servi est effacé pour de bon. Ce qui est dans une commande garde sa ligne (`retire_le`)
 * et disparaît des listes et du site : les anciennes commandes et les comptes restent justes.
 */
type Quoi = 'offres' | 'eleveurs' | 'types' | 'commandes';
interface Plan extends AvantSuppression { faire: () => Promise<void> }
const refuser = (phrase: string, commandes: AvantSuppression['commandes'] = []): Plan => ({ possible: false, phrase, commandes, faire: () => Promise.reject(new Refus(409, phrase)) });
const s = (n: number): string => (n > 1 ? 's' : '');
const COMPTES = 'vos anciennes commandes et vos comptes ne changent pas';

/** Ce que ces lots touchent. Une commande déjà promise bloque ; une demande pas encore acceptée perd seulement sa répartition. */
async function regarderLots(c: pg.PoolClient, ids: readonly number[]) {
  const touchees = (await c.query<{ id: number; reference: string; nom: string; statut: string }>(`SELECT c.id, c.reference, coalesce(c.nom_donne, cl.nom) AS nom, c.statut FROM commande c JOIN client cl ON cl.id = c.client_id
    WHERE c.statut IN ('NOUVELLE','AVANCE_ATTENDUE','RESERVEE','CONFIRMEE') AND (c.reservee_sur_id = ANY($1::bigint[]) OR EXISTS (SELECT 1 FROM commande_part p WHERE p.commande_id = c.id AND p.offre_id = ANY($1::bigint[]))) ORDER BY c.id`, [ids])).rows;
  const attentes = (await c.query<{ n: number }>('SELECT count(*)::int AS n FROM attente_retour WHERE offre_id = ANY($1::bigint[]) AND prevenu_le IS NULL', [ids])).rows[0]!.n;
  const servis = (await c.query<{ id: number }>(`SELECT o.id FROM offre o WHERE o.id = ANY($1::bigint[]) AND (EXISTS (SELECT 1 FROM commande c WHERE c.offre_demandee_id = o.id OR c.reservee_sur_id = o.id)
    OR EXISTS (SELECT 1 FROM commande_part p WHERE p.offre_id = o.id) OR EXISTS (SELECT 1 FROM mouvement_stock m WHERE m.offre_id = o.id AND m.motif IN ('COMMANDE','ANNULATION')))`, [ids])).rows.map((o) => o.id);
  return { bloquent: touchees.filter((x) => x.statut !== 'NOUVELLE').map(({ id, reference, nom }) => ({ id, reference, nom })), demandes: touchees.filter((x) => x.statut === 'NOUVELLE').map((x) => x.id), attentes, servis };
}
type Regard = Awaited<ReturnType<typeof regarderLots>>;
const bloque = (quoi: string, r: Regard): Plan => refuser(`${quoi}. Livrez-${r.bloquent.length > 1 ? 'les' : 'la'} ou annulez-${r.bloquent.length > 1 ? 'les' : 'la'} d’abord.`, r.bloquent);
const suites = (r: Regard): string => [
  r.demandes.length ? ` ${r.demandes.length} demande${s(r.demandes.length)} pas encore acceptée${s(r.demandes.length)} ${r.demandes.length > 1 ? 'seront' : 'sera'} à répartir de nouveau.` : '',
  r.attentes ? ` ${r.attentes} client${s(r.attentes)} ${r.attentes > 1 ? 'attendaient' : 'attendait'} leur retour : ${r.attentes > 1 ? 'leurs demandes sont effacées' : 'sa demande est effacée'} aussi.` : ''].join('');

async function retirerLots(c: pg.PoolClient, ids: readonly number[], r: Regard): Promise<void> {
  await c.query('UPDATE commande SET version = version + 1 WHERE id = ANY($1::bigint[])', [r.demandes]);
  await c.query('DELETE FROM commande_part WHERE offre_id = ANY($1::bigint[]) AND commande_id = ANY($2::bigint[])', [ids, r.demandes]);
  await c.query('DELETE FROM attente_retour WHERE offre_id = ANY($1::bigint[])', [ids]);
  const neufs = ids.filter((id) => !r.servis.includes(id));
  await c.query('DELETE FROM mouvement_stock WHERE offre_id = ANY($1::bigint[])', [neufs]);
  await c.query('DELETE FROM offre WHERE id = ANY($1::bigint[])', [neufs]);
  await c.query('UPDATE offre SET retire_le = now(), version = version + 1 WHERE id = ANY($1::bigint[])', [r.servis]);
}

async function planLot(c: pg.PoolClient, id: number): Promise<Plan> {
  const o = (await c.query<{ stock: number; arrivage: boolean }>('SELECT stock, disponible_le IS NOT NULL AS arrivage FROM offre WHERE id = $1 AND retire_le IS NULL FOR UPDATE', [id])).rows[0];
  if (!o) throw new Refus(404, 'Ces poulets ne sont plus dans votre liste.');
  const r = await regarderLots(c, [id]), quoi = o.arrivage ? 'Cet arrivage' : 'Ce lot';
  if (r.bloquent.length) return bloque(`${quoi} est dans ${r.bloquent.length > 1 ? 'des commandes en cours' : 'une commande en cours'}`, r);
  const fin = r.servis.length ? `${quoi} quitte le site et vos stocks. Il a déjà servi à une commande : ${COMPTES}.` : `${quoi} quitte le site et vos stocks. Il n’a jamais servi à une commande : il est effacé pour de bon.`;
  return { possible: true, phrase: fin + suites(r), commandes: [], faire: () => retirerLots(c, [id], r) };
}

/** Un éleveur ou un type de poulet : ses lots partent avec lui. */
async function planGroupe(c: pg.PoolClient, table: 'eleveur' | 'type_poulet', id: number): Promise<Plan> {
  const eleveur = table === 'eleveur', colonne = eleveur ? 'eleveur_id' : 'type_id';
  if (!(await c.query(`SELECT 1 FROM ${table} WHERE id = $1 AND retire_le IS NULL FOR UPDATE`, [id])).rowCount) throw new Refus(404, eleveur ? 'Cet éleveur n’est plus dans votre liste.' : 'Ce poulet n’est plus dans votre liste.');
  const lots = (await c.query<{ id: number; stock: number }>(`SELECT id, stock FROM offre WHERE ${colonne} = $1 AND retire_le IS NULL ORDER BY id FOR UPDATE`, [id])).rows, ids = lots.map((o) => o.id), r = await regarderLots(c, ids);
  if (r.bloquent.length) return bloque(`${eleveur ? 'Ses poulets sont' : 'Ce poulet est'} dans ${r.bloquent.length > 1 ? 'des commandes en cours' : 'une commande en cours'}`, r);
  // Des lots supprimés avant lui, ou une demande de ce type sans lot, comptent aussi.
  const servi = r.servis.length > 0 || Boolean((await c.query(`SELECT 1 FROM offre WHERE ${colonne} = $1 AND retire_le IS NOT NULL${eleveur ? '' : ' UNION ALL SELECT 1 FROM commande WHERE type_id = $1'} LIMIT 1`, [id])).rowCount);
  const n = lots.reduce((t, o) => t + o.stock, 0);
  const phrase = (lots.length ? `${lots.length > 1 ? `Ses ${lots.length} lots` : 'Son lot'} (${poulets(n)}) ${lots.length > 1 ? 'quittent' : 'quitte'} aussi le site et vos stocks. ` : '')
    + (servi ? `Il a déjà servi à une commande : il disparaît de vos listes, mais ${COMPTES}.` : 'Il n’a jamais servi à une commande : il est effacé pour de bon.');
  return { possible: true, phrase: phrase + suites(r), commandes: [], faire: async () => {
    await retirerLots(c, ids, r);
    await c.query(servi ? `UPDATE ${table} SET retire_le = now() WHERE id = $1` : `DELETE FROM ${table} WHERE id = $1`, [id]);
  } };
}

async function planCommande(c: pg.PoolClient, id: number): Promise<Plan> {
  await c.query('SELECT 1 FROM commande WHERE id = $1 FOR UPDATE', [id]);
  const x = await lireCommande(c, id);
  if (!x) throw new Refus(404, 'Cette commande n’existe plus.');
  if (x.statut === 'LIVREE' || x.statut === 'TERMINEE') return refuser(`Cette commande est « ${NOMS_STATUT[x.statut]} » : elle compte dans vos bénéfices, elle ne se supprime pas.`);
  if (x.sommes.length) return refuser(x.statut === 'ANNULEE' ? 'De l’argent a été noté sur cette commande : elle reste dans votre historique.' : 'De l’argent a été noté sur cette commande : annulez-la, elle restera dans votre historique.');
  const seule = !(await c.query('SELECT 1 FROM commande WHERE client_id = $1 AND id <> $2 LIMIT 1', [x.clientId, id])).rowCount;
  return { possible: true, commandes: [], phrase: `Aucun argent n’est noté : elle est effacée pour de bon.${x.statut === 'CONFIRMEE' ? ` ${poulets(x.quantite)} ${x.quantite > 1 ? 'reviennent' : 'revient'} dans vos stocks.` : ''}${x.reserveeSurId ? ` ${poulets(x.quantite)} ne ${x.quantite > 1 ? 'sont' : 'est'} plus gardé${s(x.quantite)} sur l’arrivage.` : ''}${seule ? ` ${x.nomClient} n’a pas d’autre commande : sa fiche de client est effacée aussi.` : ''}`,
    faire: async () => {
      if (x.statut === 'CONFIRMEE') await deplacer(c, id, x.parts, 1);
      // Le stock garde toutes ses lignes, sans la commande.
      await c.query('UPDATE mouvement_stock SET commande_id = NULL WHERE commande_id = $1', [id]);
      await c.query(`DELETE FROM action_annulable WHERE genre IN ('COMMANDE','AJOUT_COMMANDE','DEMANDE_AVIS') AND cible_id = $1`, [id]);
      await c.query('DELETE FROM commande WHERE id = $1', [id]);
      if (seule) await c.query('DELETE FROM client WHERE id = $1', [x.clientId]);
      if (x.reserveeSurId) await suivreArrivage(c, x.reserveeSurId);
    } };
}

const PLANS: Record<Quoi, (c: pg.PoolClient, id: number) => Promise<Plan>> = { offres: planLot, eleveurs: (c, id) => planGroupe(c, 'eleveur', id), types: (c, id) => planGroupe(c, 'type_poulet', id), commandes: planCommande };

export const routesSuppression: FastifyPluginAsync<{ base: Base }> = async (app, { base }) => {
  for (const [quoi, plan] of Object.entries(PLANS)) {
    // Ce qui va se passer, avant de confirmer. Ne change rien.
    app.get<{ Params: { id: string } }>(`/${quoi}/:id/suppression`, { schema: { params: parId } }, async (req): Promise<AvantSuppression> => transaction(base, async (c) => {
      const { possible, phrase, commandes } = await plan(c, Number(req.params.id));
      return { possible, phrase, commandes };
    }));
    app.post<{ Params: { id: string } }>(`/${quoi}/:id/supprimer`, { schema: { params: parId } }, async (req): Promise<Fait> => {
      try { await unParUn(base, async (c) => (await plan(c, Number(req.params.id))).faire()); } catch (e) {
        if ((e as { code?: string }).code === '23503') throw new Refus(409, 'Une commande vient d’arriver dessus. Regardez-la, puis recommencez.');
        throw e;
      }
      return { action: null };
    });
  }
};

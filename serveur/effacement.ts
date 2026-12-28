import type pg from 'pg';
import { francs, NOMS_STATUT, normaliserNumeroClient } from '../partage/metier.ts';
import type { AEffacer } from '../partage/modeles.ts';
import { transaction, type Base } from './base.ts';
import { lireCommandes } from './commandes.ts';
import { Refus } from './refus.ts';

const lire = async (c: Pick<pg.PoolClient, 'query'>, saisi: string, verrou: boolean): Promise<{ clientId: number | null; vu: AEffacer }> => {
  const numero = normaliserNumeroClient(saisi);
  if (!numero) throw new Refus(400, 'Ce numéro ne va pas. Exemples : 77 000 00 00, 33 800 00 00, ou +33 6 00 00 00 00 pour l’étranger.');
  // Le verrou fait attendre une nouvelle commande de ce numéro.
  const client = (await c.query<{ id: number; nom: string }>(`SELECT id, nom FROM client WHERE telephone = $1 ${verrou ? 'FOR UPDATE' : ''}`, [numero])).rows[0];
  const attentes = (await c.query<{ nom: string }>('SELECT nom FROM attente_retour WHERE telephone = $1', [numero])).rows;
  if (!client && !attentes.length) throw new Refus(404, 'Aucun client et aucun « Prévenez-moi » avec ce numéro.');
  const commandes = client ? await lireCommandes(c, 'WHERE c.client_id = $1 ORDER BY c.id', [client.id]) : [];
  const avis = client ? (await c.query<{ texte: string; nom: string | null }>('SELECT a.texte, a.nom FROM avis a JOIN commande c ON c.id = a.commande_id WHERE c.client_id = $1 ORDER BY a.id', [client.id])).rows : [];
  const noms = [...new Set([...(client ? [client.nom] : []), ...commandes.map((x) => x.nom), ...attentes.map((x) => x.nom), ...avis.flatMap((x) => x.nom ?? [])])];
  // Un avis ajouté sans commande n'a pas de numéro : on ne peut que signaler le même nom.
  const avisMemeNom = (await c.query('SELECT 1 FROM avis WHERE commande_id IS NULL AND lower(nom) = ANY($1)', [noms.map((n) => n.toLowerCase())])).rowCount ?? 0;
  return { clientId: client?.id ?? null, vu: {
    numero, avis: avis.map((x) => x.texte), avisMemeNom, attentes: attentes.length, commandes: commandes.map((x) => x.reference),
    noms, lieux: [...new Set(commandes.map((x) => x.lieu))],
    empechements: commandes.flatMap((x) => (x.aRegler ? [`${x.reference} : il reste ${francs(x.aRegler)} à régler avec le client.`]
      : x.statut === 'TERMINEE' || x.statut === 'ANNULEE' ? [] : [`${x.reference} est « ${NOMS_STATUT[x.statut]} » : elle n’est pas finie.`])),
  } };
};

/** Ce qui serait effacé pour ce numéro. Ne change rien. */
export const preparerEffacement = async (base: Base, saisi: string): Promise<AEffacer> => (await lire(base, saisi, false)).vu;

/** Retire le nom, le numéro et le lieu partout. Les quantités, les montants et le stock ne bougent pas. */
export async function effacerClient(base: Base, saisi: string): Promise<AEffacer> {
  return transaction(base, async (c) => {
    const { clientId, vu } = await lire(c, saisi, true);
    if (vu.empechements.length) throw new Refus(409, vu.empechements.join(' '));
    await c.query('DELETE FROM attente_retour WHERE telephone = $1', [vu.numero]);
    await c.query('DELETE FROM envoi_public WHERE cle = $1', [`tel:${vu.numero}`]);
    if (clientId === null) return vu;
    // Les « Annuler » en attente contiennent encore l'ancien nom et l'ancien lieu.
    await c.query(`DELETE FROM action_annulable WHERE genre IN ('COMMANDE','AJOUT_COMMANDE') AND cible_id IN (SELECT id FROM commande WHERE client_id = $1)
      OR genre = 'ARRIVAGE' AND EXISTS (SELECT 1 FROM jsonb_array_elements(avant->'commandes') x JOIN commande c ON c.id = (x->'commande'->>'id')::bigint WHERE c.client_id = $1)`, [clientId]);
    // Une note écrite par Babacar peut contenir un nom ou un numéro.
    await c.query('UPDATE reglement_client SET note = NULL WHERE commande_id IN (SELECT id FROM commande WHERE client_id = $1)', [clientId]);
    // Ses mots restent, sans son nom : l'accord pour le montrer tombe avec lui.
    await c.query('UPDATE avis SET nom = NULL, accord_nom = false WHERE commande_id IN (SELECT id FROM commande WHERE client_id = $1)', [clientId]);
    await c.query(`UPDATE commande SET nom_donne = NULL, lieu = 'Lieu effacé', cle_envoi = NULL, version = version + 1 WHERE client_id = $1`, [clientId]);
    await c.query(`UPDATE client SET nom = 'Client effacé', telephone = NULL, efface_le = now() WHERE id = $1`, [clientId]);
    return vu;
  });
}

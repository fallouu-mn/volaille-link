import type pg from 'pg';
import { francs, NOMS_STATUT, normaliserNumeroClient } from '../partage/metier.ts';
import type { AEffacer } from '../partage/modeles.ts';
import { transaction, type Base } from './base.ts';
import { lireCommandes } from './commandes.ts';
import { NUMERO_REFUSE, Refus } from './refus.ts';

const lire = async (c: Pick<pg.PoolClient, 'query'>, saisi: string, verrou: boolean): Promise<{ clientId: number | null; vu: AEffacer }> => {
  const numero = normaliserNumeroClient(saisi);
  if (!numero) throw new Refus(400, NUMERO_REFUSE);
  // Le verrou fait attendre une nouvelle commande de ce numéro.
  const client = (await c.query<{ id: number; nom: string }>(`SELECT id, nom FROM client WHERE telephone = $1 ${verrou ? 'FOR UPDATE' : ''}`, [numero])).rows[0];
  const attentes = (await c.query<{ nom: string }>('SELECT nom FROM attente_retour WHERE telephone = $1', [numero])).rows;
  if (!client && !attentes.length) throw new Refus(404, 'Aucun client et aucun « Prévenez-moi » avec ce numéro.');
  const commandes = client ? await lireCommandes(c, 'WHERE c.client_id = $1 ORDER BY c.id', [client.id]) : [];
  const siens = client ? (await c.query<{ id: number; texte: string; nom: string | null }>('SELECT a.id, a.texte, a.nom FROM avis a JOIN commande c ON c.id = a.commande_id WHERE c.client_id = $1 ORDER BY a.id', [client.id])).rows : [];
  const noms = [...new Set([...(client ? [client.nom] : []), ...commandes.map((x) => x.nom), ...attentes.map((x) => x.nom), ...siens.flatMap((x) => x.nom ?? [])])];
  // Un avis ajouté sans commande n'a pas de numéro : on ne peut que signaler le même nom.
  const homonymes = (await c.query<{ id: number; texte: string }>('SELECT id, texte FROM avis WHERE commande_id IS NULL AND lower(nom) = ANY($1) ORDER BY id', [noms.map((n) => n.toLowerCase())])).rows;
  return { clientId: client?.id ?? null, vu: {
    numero, avis: [...siens.map(({ id, texte }) => ({ id, texte, memeNom: false })), ...homonymes.map((x) => ({ ...x, memeNom: true }))], attentes: attentes.length, commandes: commandes.map((x) => x.reference),
    noms, lieux: [...new Set(commandes.map((x) => x.lieu))],
    empechements: commandes.flatMap((x) => (x.aRegler ? [`${x.reference} : il reste ${francs(x.aRegler)} à régler avec le client.`]
      : x.statut === 'TERMINEE' || x.statut === 'ANNULEE' ? [] : [`${x.reference} est « ${NOMS_STATUT[x.statut]} » : elle n’est pas finie.`])),
  } };
};

/** Ce qui serait effacé pour ce numéro. Ne change rien. */
export const preparerEffacement = async (base: Base, saisi: string): Promise<AEffacer> => (await lire(base, saisi, false)).vu;

/** Retire le nom, le numéro, le lieu et l'occasion partout. Les quantités, les montants et le stock ne bougent pas. `avisASupprimer` : ceux que Babacar a choisi de supprimer aussi. */
export async function effacerClient(base: Base, saisi: string, avisASupprimer: readonly number[] = []): Promise<AEffacer> {
  return transaction(base, async (c) => {
    const { clientId, vu } = await lire(c, saisi, true);
    if (vu.empechements.length) throw new Refus(409, vu.empechements.join(' '));
    // Seulement des avis montrés à Babacar pour ce client.
    if (avisASupprimer.some((id) => !vu.avis.some((a) => a.id === id))) throw new Refus(409, 'Ses avis ont changé depuis. Regardez encore une fois avant d’effacer.');
    await c.query('DELETE FROM avis WHERE id = ANY($1)', [avisASupprimer]);
    await c.query('DELETE FROM attente_retour WHERE telephone = $1', [vu.numero]);
    await c.query('DELETE FROM envoi_public WHERE cle = $1', [`tel:${vu.numero}`]);
    if (clientId === null) return vu;
    // Sans aucune commande, il n'y a pas de compte à garder : toute la fiche part.
    if (!vu.commandes.length) { await c.query('DELETE FROM client WHERE id = $1', [clientId]); return vu; }
    // Les « Annuler » en attente contiennent encore l'ancien nom et l'ancien lieu.
    await c.query(`DELETE FROM action_annulable WHERE genre IN ('COMMANDE','AJOUT_COMMANDE') AND cible_id IN (SELECT id FROM commande WHERE client_id = $1)
      OR genre = 'ARRIVAGE' AND EXISTS (SELECT 1 FROM jsonb_array_elements(avant->'commandes') x JOIN commande c ON c.id = (x->'commande'->>'id')::bigint WHERE c.client_id = $1)`, [clientId]);
    await c.query(`DELETE FROM action_annulable WHERE genre = 'AVIS' AND (cible_id = ANY($2) OR cible_id IN (SELECT a.id FROM avis a JOIN commande c ON c.id = a.commande_id WHERE c.client_id = $1))`, [clientId, avisASupprimer]);
    // Une note écrite par Babacar peut contenir un nom ou un numéro.
    await c.query('UPDATE reglement_client SET note = NULL WHERE commande_id IN (SELECT id FROM commande WHERE client_id = $1)', [clientId]);
    // Ses mots restent, sans son nom : l'accord pour le montrer tombe avec lui.
    await c.query('UPDATE avis SET nom = NULL, accord_nom = false, accord_nom_le = NULL WHERE commande_id IN (SELECT id FROM commande WHERE client_id = $1)', [clientId]);
    await c.query(`UPDATE commande SET nom_donne = NULL, lieu = 'Lieu effacé', cle_envoi = NULL, occasion = NULL, version = version + 1 WHERE client_id = $1`, [clientId]);
    await c.query(`UPDATE client SET nom = 'Client effacé', telephone = NULL, efface_le = now() WHERE id = $1`, [clientId]);
    return vu;
  });
}

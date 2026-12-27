import type pg from 'pg';
import { Refus } from './refus.ts';

/**
 * La seule porte pour changer le stock d'une offre. À appeler dans une transaction : le stock et sa ligne `mouvement_stock` vont ensemble.
 * Un retrait plus grand que le stock ne modifie aucune ligne : on refuse, et toute la transaction est annulée.
 */
export async function varier(c: pg.PoolClient, offreId: number, variation: number, motif: 'CORRECTION' | 'COMMANDE' | 'ANNULATION', commandeId: number | null = null): Promise<void> {
  const r = variation < 0
    ? await c.query('UPDATE offre SET stock = stock - $1, version = version + 1 WHERE id = $2 AND stock >= $1', [-variation, offreId])
    : await c.query('UPDATE offre SET stock = stock + $1, version = version + 1 WHERE id = $2', [variation, offreId]);
  if (!r.rowCount) throw new Refus(409, 'Il n’y a plus assez de poulets.');
  await c.query('INSERT INTO mouvement_stock (offre_id, variation, motif, commande_id) VALUES ($1, $2, $3, $4)', [offreId, variation, motif, commandeId]);
}

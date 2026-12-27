import type pg from 'pg';
import { cleAdresse } from './adresse.ts';
import type { Base } from './base.ts';
import { Refus } from './refus.ts';

// Au Sénégal, beaucoup de téléphones partagent la même adresse internet : la limite par adresse reste large.
export const PAR_ADRESSE = 30;
export const PAR_NUMERO = 5;
const UNE_HEURE = `interval '1 hour'`;

/** Efface les compteurs de plus d'une heure : ils contiennent des numéros. */
export async function oublierEnvois(base: Base): Promise<void> {
  await base.query(`DELETE FROM envoi_public WHERE cle IN (SELECT cle FROM envoi_public WHERE debut < now() - ${UNE_HEURE} FOR UPDATE SKIP LOCKED)`);
}

/**
 * Compte un envoi du site, dans la transaction qui l'enregistre : un envoi refusé ne compte pas, et des envois en même temps passent l'un après l'autre.
 * `numero` est déjà sous sa forme unique (+221…).
 */
export async function compterEnvoi(c: pg.PoolClient, ip: string, numero: string): Promise<void> {
  for (const [cle, max] of [[`ip:${cleAdresse(ip)}`, PAR_ADRESSE], [`tel:${numero}`, PAR_NUMERO]] as const) {
    const { envois } = (await c.query<{ envois: number }>(`INSERT INTO envoi_public AS e (cle, envois) VALUES ($1, 1) ON CONFLICT (cle) DO UPDATE
      SET envois = CASE WHEN e.debut < now() - ${UNE_HEURE} THEN 1 ELSE e.envois + 1 END, debut = CASE WHEN e.debut < now() - ${UNE_HEURE} THEN now() ELSE e.debut END RETURNING envois`, [cle])).rows[0]!;
    if (envois > max) throw new Refus(429, 'Trop de demandes pour le moment. Écrivez directement à Babacar sur WhatsApp.');
  }
}

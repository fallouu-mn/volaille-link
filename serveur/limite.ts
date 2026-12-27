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

const compteurs = (ip: string, numero: string): [string, number][] => [[`ip:${cleAdresse(ip)}`, PAR_ADRESSE], [`tel:${numero}`, PAR_NUMERO]];
const trop = (): Refus => new Refus(429, 'Trop de demandes pour le moment. Écrivez directement à Babacar sur WhatsApp.');

/** Refuse tout de suite si la limite est déjà atteinte. `numero` est déjà sous sa forme unique (+221…). */
export async function verifierEnvois(c: pg.PoolClient, ip: string, numero: string): Promise<void> {
  const l = compteurs(ip, numero);
  if ((await c.query(`SELECT 1 FROM envoi_public e JOIN unnest($1::text[], $2::int[]) AS m (cle, max) ON m.cle = e.cle WHERE e.envois >= m.max AND e.debut >= now() - ${UNE_HEURE}`,
    [l.map(([cle]) => cle), l.map(([, max]) => max)])).rowCount) throw trop();
}

/**
 * Compte l'envoi. À appeler en dernier, dans la transaction qui l'enregistre : un envoi refusé ne compte pas, des envois en même temps ne dépassent pas la limite,
 * et les clients qui partagent une adresse ne s'attendent qu'un instant.
 */
export async function compterEnvoi(c: pg.PoolClient, ip: string, numero: string): Promise<void> {
  for (const [cle, max] of compteurs(ip, numero)) {
    const { envois } = (await c.query<{ envois: number }>(`INSERT INTO envoi_public AS e (cle, envois) VALUES ($1, 1) ON CONFLICT (cle) DO UPDATE
      SET envois = CASE WHEN e.debut < now() - ${UNE_HEURE} THEN 1 ELSE e.envois + 1 END, debut = CASE WHEN e.debut < now() - ${UNE_HEURE} THEN now() ELSE e.debut END RETURNING envois`, [cle])).rows[0]!;
    if (envois > max) throw trop();
  }
}

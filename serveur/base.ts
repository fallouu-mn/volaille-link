import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import pg from 'pg';

// Les identifiants et montants arrivent en nombres ordinaires : ils restent loin de la limite.
pg.types.setTypeParser(pg.types.builtins.INT8, Number);
// Une date seule reste « AAAA-MM-JJ », sans décalage d'heure.
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);

export type Base = pg.Pool;
export const ouvrirBase = (adresse: string): Base => {
  const base = new pg.Pool({ connectionString: adresse, max: 5, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 15_000 });
  base.on('error', (e) => console.error('Connexion à la base perdue :', e.message));
  return base;
};

/** Tout réussit, ou rien n'est gardé. */
export async function transaction<T>(base: Base, travail: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await base.connect();
  try {
    await c.query('BEGIN');
    const r = await travail(c);
    await c.query('COMMIT');
    return r;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

/**
 * Pour tout ce que Babacar change dans les commandes et les stocks : un changement à la fois, dans l'ordre d'arrivée.
 * Une arrivée touche beaucoup de commandes et un stock : sans cet ordre, deux gestes en même temps pourraient se bloquer l'un l'autre.
 */
export const unParUn = <T>(base: Base, travail: (c: pg.PoolClient) => Promise<T>): Promise<T> => transaction(base, async (c) => {
  await c.query('SELECT pg_advisory_xact_lock(774839)');
  return travail(c);
});

const DOSSIER = new URL('./migrations/', import.meta.url);

/** Applique les fichiers SQL pas encore passés, dans l'ordre de leur nom. */
export async function migrer(base: Base): Promise<string[]> {
  const fichiers = (await readdir(DOSSIER)).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  return transaction(base, async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(774836)');
    await c.query('CREATE TABLE IF NOT EXISTS migration (nom text PRIMARY KEY, empreinte text NOT NULL, faite_le timestamptz NOT NULL DEFAULT now())');
    const faites = new Map((await c.query<{ nom: string; empreinte: string }>('SELECT nom, empreinte FROM migration')).rows.map((m) => [m.nom, m.empreinte]));
    const nouvelles: string[] = [];
    for (const nom of fichiers) {
      const sql = (await readFile(new URL(nom, DOSSIER), 'utf8')).replaceAll('\r\n', '\n');
      const empreinte = createHash('sha256').update(sql).digest('hex');
      const avant = faites.get(nom);
      if (avant === empreinte) continue;
      if (avant) throw new Error(`La migration ${nom} a été modifiée après son passage. Crée un nouveau fichier à la place.`);
      await c.query(sql);
      await c.query('INSERT INTO migration (nom, empreinte) VALUES ($1, $2)', [nom, empreinte]);
      nouvelles.push(nom);
    }
    return nouvelles;
  });
}

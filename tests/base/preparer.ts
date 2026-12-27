import { migrer, ouvrirBase, type Base } from '../../serveur/base.ts';

const cible = (adresse: string): string => { const u = new URL(adresse); return `${u.hostname.replace('-pooler', '')}${u.pathname}`; };

/** Vide puis recrée la base de TEST. Refuse de toucher à la base de développement. */
export async function baseDeTest(): Promise<Base> {
  const test = process.env.TEST_DATABASE_URL;
  const dev = process.env.DATABASE_URL;
  if (!test) throw new Error('Il manque TEST_DATABASE_URL dans .env');
  if (dev && cible(dev) === cible(test)) throw new Error('TEST_DATABASE_URL est la même base que DATABASE_URL : arrêt, pour ne rien effacer.');
  const base = ouvrirBase(test);
  await base.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await migrer(base);
  return base;
}

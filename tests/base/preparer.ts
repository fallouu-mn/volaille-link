import { migrer, ouvrirBase, type Base } from '../../serveur/base.ts';

const cible = (adresse: string): string => { const u = new URL(adresse); return `${u.hostname.replace('-pooler', '')}${u.pathname}`; };

/**
 * Vide puis recrée une partie de la base de TEST, une par fichier de tests : ils tournent en même temps sans se gêner.
 * Refuse de toucher à la base de développement.
 */
export async function baseDeTest(partie: 'socle' | 'google' | 'lots' | 'connexion' | 'stocks' | 'commandes' | 'suivi' | 'exemples' | 'public' | 'limites' | 'effacement' | 'reservations' | 'arrivees' | 'reglages' | 'prevenir' | 'avis' | 'babacar' | 'fete' | 'notifications' | 'supprimer' | 'types' | 'essai'): Promise<Base> {
  const test = process.env.TEST_DATABASE_URL;
  const dev = process.env.DATABASE_URL;
  if (!test) throw new Error('Il manque TEST_DATABASE_URL dans .env');
  if (dev && cible(dev) === cible(test)) throw new Error('TEST_DATABASE_URL est la même base que DATABASE_URL : arrêt, pour ne rien effacer.');
  // L'adresse directe de Neon : la version « -pooler » n'accepte pas de choisir la partie à l'ouverture.
  const adresse = new URL(test);
  adresse.hostname = adresse.hostname.replace('-pooler', '');
  adresse.searchParams.set('options', `-c search_path=test_${partie}`);
  const base = ouvrirBase(adresse.href);
  await base.query(`DROP SCHEMA IF EXISTS test_${partie} CASCADE; CREATE SCHEMA test_${partie}`);
  await migrer(base);
  return base;
}

// « npm run mot-de-passe » : change le mot de passe de Babacar et ferme toutes ses sessions.
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { ouvrirBase } from './base.ts';
import { changerMotDePasse } from './connexion.ts';

/** Demande deux fois le mot de passe. Ce qui est tapé part dans une sortie muette, jamais à l'écran. */
export async function demander(entree: NodeJS.ReadableStream & { isTTY?: boolean }, ecran: { write(texte: string): unknown }, abandon: () => void): Promise<string> {
  const muette = new Writable({ write(_m, _c, suite) { suite(); } });
  const clavier = createInterface({ input: entree, output: muette, terminal: entree.isTTY ?? false, historySize: 0 });
  clavier.on('SIGINT', abandon);
  const lignes = clavier[Symbol.asyncIterator]();
  const lire = async (question: string): Promise<string> => {
    ecran.write(question);
    const { value, done } = await lignes.next();
    ecran.write('\n');
    return done ? '' : value;
  };
  try {
    const premier = await lire('Nouveau mot de passe (rien ne s’affiche) : ');
    if (premier !== await lire('Encore une fois : ')) throw new Error('Les deux mots de passe sont différents.');
    return premier;
  } finally { clavier.close(); }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const adresse = process.env.DATABASE_URL;
  if (!adresse) { console.error('Il manque DATABASE_URL.'); process.exit(1); }
  console.log(`Base « ${new URL(adresse).pathname.slice(1)} »`);
  try {
    const nouveau = await demander(process.stdin, process.stdout, () => { console.log('\nAbandon, rien n’a changé.'); process.exit(130); });
    const base = ouvrirBase(adresse);
    try { console.log(`Mot de passe changé. Sessions fermées : ${await changerMotDePasse(base, nouveau)}.`); } finally { await base.end(); }
  } catch (e) {
    console.error(`Rien n’a changé. ${e instanceof Error ? e.message : ''}`);
    process.exitCode = 1;
  }
}

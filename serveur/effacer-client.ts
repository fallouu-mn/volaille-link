// « npm run effacer-client » : retire le nom, le numéro et le lieu d'un client qui le demande. Les montants restent.
import { createInterface } from 'node:readline';
import { ouvrirBase } from './base.ts';
import { effacerClient, preparerEffacement } from './effacement.ts';

const adresse = process.env.DATABASE_URL;
if (!adresse) { console.error('Il manque DATABASE_URL.'); process.exit(1); }
const clavier = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY ?? false, historySize: 0 });
clavier.on('SIGINT', () => { console.log('\nAbandon, rien n’a changé.'); process.exit(130); });
const lignes = clavier[Symbol.asyncIterator]();
const demander = async (question: string): Promise<string> => {
  process.stdout.write(question);
  const { value, done } = await lignes.next();
  return done ? '' : value.trim();
};
const liste = (l: string[]): string => l.join(', ') || 'rien';

const base = ouvrirBase(adresse);
try {
  console.log(`Base « ${new URL(adresse).pathname.slice(1)} »`);
  const numero = await demander('Numéro du client : ');
  const vu = await preparerEffacement(base, numero);
  console.log(`\nCe qui sera effacé :\n  Numéro : ${vu.numero}\n  Nom : ${liste(vu.noms)}\n  Lieu de livraison : ${liste(vu.lieux)}\n  « Prévenez-moi » : ${vu.attentes}`);
  console.log(`Ce qui reste, sans son nom :\n  Quantités et montants de ${vu.commandes.length} commande(s) : ${liste(vu.commandes)}`);
  if (vu.avis.length) console.log(`  ${vu.avis.length} avis, sans son nom : ses mots ne sont pas effacés. Relisez-les, ils peuvent contenir un nom.`);
  if (vu.avisMemeNom) console.log(`  ${vu.avisMemeNom} avis sans commande au même nom : regardez dans « Avis » s’il est de lui.`);
  if (vu.empechements.length) {
    console.error(`\nImpossible pour le moment. Rien n’a changé.\n${vu.empechements.map((x) => `  ${x}`).join('\n')}`);
    process.exitCode = 1;
  } else if ((await demander('\nC’est définitif. Écrivez EFFACER pour confirmer : ')) === 'EFFACER') {
    await effacerClient(base, numero);
    console.log('C’est effacé.');
  } else console.log('Abandon, rien n’a changé.');
} catch (e) {
  console.error(`Rien n’a changé. ${e instanceof Error ? e.message : ''}`);
  process.exitCode = 1;
} finally { clavier.close(); await base.end(); }

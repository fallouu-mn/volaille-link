// « npm run demo » ajoute des données d'exemple. « npm run demo:enlever » les retire, sans toucher aux vraies.
import { migrer, ouvrirBase } from './base.ts';
import { ajouterExemples, enleverExemples } from './exemples.ts';

const enlever = process.argv[2] === 'enlever';
const adresse = process.env.DATABASE_URL;
// RENDER : posé par l'hébergeur lui-même. PROXYS : rempli seulement en ligne.
const enLigne = process.env.NODE_ENV === 'production' || Boolean(process.env.RENDER) || Boolean(process.env.PROXYS?.trim());
if (!adresse) { console.error('Il manque DATABASE_URL.'); process.exit(1); }
if (enLigne && !enlever) { console.error('Refusé : les données d’exemple ne s’ajoutent jamais en ligne.'); process.exit(1); }
const base = ouvrirBase(adresse);
try {
  await migrer(base);
  console.log(`Base « ${new URL(adresse).pathname.slice(1)} »`);
  if (enlever) {
    const n = await enleverExemples(base);
    console.log(n.commandes || n.offres || n.eleveurs || n.clients ? `Exemples enlevés : ${n.eleveurs} éleveurs, ${n.offres} offres, ${n.clients} clients, ${n.commandes} commandes. Vos vraies données n’ont pas bougé.` : 'Il n’y avait aucun exemple à enlever.');
  } else {
    const n = await ajouterExemples(base);
    console.log(`Exemples ajoutés : ${n.eleveurs} éleveurs, ${n.offres} offres, ${n.commandes} commandes. Ils ne sont jamais sur le site public.`);
    console.log('Pour les enlever : npm run demo:enlever');
  }
} catch (e) {
  console.error(`Rien n’a changé. ${e instanceof Error ? e.message : ''}`);
  process.exitCode = 1;
} finally { await base.end(); }

import { creerApp } from './app.ts';
import { migrer, ouvrirBase } from './base.ts';

const adresse = process.env.DATABASE_URL;
if (!adresse) {
  console.error('Il manque DATABASE_URL dans le fichier .env.');
  process.exit(1);
}
const enLigne = process.env.NODE_ENV === 'production';
const base = ouvrirBase(adresse);
try {
  const faites = await migrer(base);
  console.log(faites.length ? `Base mise à jour : ${faites.join(', ')}` : 'Base déjà à jour');
  const app = await creerApp(base, { journal: true, derriereProxy: enLigne });
  const port = Number(process.env.PORT ?? 8081);
  await app.listen({ port, host: enLigne ? '0.0.0.0' : '127.0.0.1' });
  console.log(`Serveur prêt sur http://localhost:${port}`);
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void app.close().then(() => base.end()).then(() => process.exit(0)); });
} catch (e) {
  console.error('Le serveur n’a pas démarré :', e instanceof Error ? e.message : e);
  process.exit(1);
}

import { lireProxys } from './adresse.ts';
import { creerApp } from './app.ts';
import { migrer, ouvrirBase } from './base.ts';
import { creerCompte } from './connexion.ts';
import { lireAdresseSite } from './page.ts';
import { lireCloudinary } from './photos.ts';

const adresse = process.env.DATABASE_URL;
if (!adresse) {
  console.error('Il manque DATABASE_URL dans le fichier .env.');
  process.exit(1);
}
const enLigne = process.env.NODE_ENV === 'production';
const base = ouvrirBase(adresse);
try {
  const derriereProxy = lireProxys(process.env.PROXYS, enLigne);
  const faites = await migrer(base);
  console.log(faites.length ? `Base mise à jour : ${faites.join(', ')}` : 'Base déjà à jour');
  if (await creerCompte(base, process.env.ADMIN_TELEPHONE, process.env.ADMIN_MOT_DE_PASSE)) console.log('Compte de Babacar créé');
  const cloudinary = lireCloudinary(process.env.CLOUDINARY_URL);
  console.log(cloudinary ? 'Photos : Cloudinary est réglé' : process.env.CLOUDINARY_URL?.trim() ? 'Photos : CLOUDINARY_URL est mal écrite, photos désactivées' : 'Photos : pas encore disponibles, CLOUDINARY_URL est vide');
  const adresseSite = lireAdresseSite(process.env.ADRESSE_SITE);
  console.log(adresseSite ? `Adresse du site : ${adresseSite}` : adresseSite === undefined ? 'Adresse du site : ADRESSE_SITE est mal écrite, elle est ignorée. Exemple : https://exemple.sn' : 'Adresse du site : pas encore choisie, la carte ouvre WhatsApp');
  const app = await creerApp(base, { journal: true, derriereProxy, cloudinary, adresseSite: adresseSite ?? null });
  const port = Number(process.env.PORT ?? 8081);
  await app.listen({ port, host: enLigne ? '0.0.0.0' : '127.0.0.1' });
  console.log(`Serveur prêt sur http://localhost:${port}`);
  for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void app.close().then(() => base.end()).then(() => process.exit(0)); });
} catch (e) {
  console.error('Le serveur n’a pas démarré :', e instanceof Error ? e.message : e);
  process.exit(1);
}

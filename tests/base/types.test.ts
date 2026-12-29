import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Accueil, OffrePublique, TypePoulet } from '../../partage/modeles.ts';
import { faireLeMenage } from '../../serveur/fichiers.ts';
import { fauxCloudinary } from '../faux-cloudinary.ts';
import { ouvrirEspace } from './espace.ts';

let e: Awaited<ReturnType<typeof ouvrirEspace>>, nuage: Awaited<ReturnType<typeof fauxCloudinary>>;
before(async () => { nuage = await fauxCloudinary(); e = await ouvrirEspace('types', nuage.compte); });
after(async () => { await e.fermer(); await nuage.fermer(); });

const liste = (): Promise<TypePoulet[]> => e.demander('GET', '/types');
const lire = async (id: number): Promise<TypePoulet> => (await liste()).find((t) => t.id === id)!;
const duSite = async (): Promise<Accueil['types']> => (await e.app.inject('/api/public/accueil')).json().types;
const offres = async (): Promise<OffrePublique[]> => (await e.app.inject('/api/public/offres')).json();
const version = async (): Promise<string> => (await e.app.inject('/api/public/version')).json().version;

test('créer un poulet : le client lit son vrai nom, sa description et « Rare »', async () => {
  const { id } = await e.demander('POST', '/types', { nomFr: ' Poulet   Brahma ', nomWo: 'Brahma bi', descriptionFr: 'Grand et calme.', rare: true }, 201);
  assert.deepEqual(await lire(id), { id, nomFr: 'Poulet Brahma', nomWo: 'Brahma bi', descriptionFr: 'Grand et calme.', descriptionWo: null, photoUrl: null, rare: true, masque: false });
  assert.deepEqual((await duSite()).at(-1), { id, nomFr: 'Poulet Brahma', nomWo: 'Brahma bi', descriptionFr: 'Grand et calme.', descriptionWo: null, photoUrl: null, rare: true });
  // Le nom français suffit. Sans nom wolof, le site montre le français.
  const simple = (await e.demander('POST', '/types', { nomFr: 'Poulet gris' }, 201)).id;
  assert.equal((await duSite()).find((t) => t.id === simple)!.nomWo, 'Poulet gris');
  for (const mauvais of [{}, { nomFr: ' ' }, { nomFr: 'A', intrus: 1 }, { nomFr: 'A', descriptionFr: 'x'.repeat(201) }, { nomFr: 'A', photoUrl: 'https://ailleurs.example/x.jpg' }]) await e.demander('POST', '/types', mauvais, 400);
  await e.annuler((await e.demander('POST', '/types', { nomFr: 'Erreur' }, 201)).action);
  assert.equal((await liste()).some((t) => t.nomFr === 'Erreur'), false);
});

test('modifier un poulet : seulement ce qui est envoyé, un nom pris est refusé, « Annuler » remet', async () => {
  const a = await e.nouveauType(), b = await e.nouveauType(), avant = await lire(a);
  const { action } = await e.demander('PATCH', `/types/${a}`, { nomFr: 'Poulet doré', descriptionFr: 'Tendre.' });
  assert.deepEqual(await lire(a), { ...avant, nomFr: 'Poulet doré', descriptionFr: 'Tendre.' });
  await e.annuler(action);
  assert.deepEqual(await lire(a), avant);
  await e.demander('PATCH', `/types/${b}`, { nomFr: avant.nomFr.toUpperCase() }, 409);
  await e.demander('PATCH', `/types/${b}`, {}, 400);
  await e.demander('PATCH', '/types/99999', { rare: true }, 404);
  await e.demander('PATCH', `/types/${b}`, { descriptionFr: '  ' });
  assert.equal((await lire(b)).descriptionFr, null);
});

test('masquer un poulet cache ses lots du site, jamais de l’espace', async () => {
  const t = await e.nouveauType(), o = await e.offre(t, 12);
  const surLeSite = async () => [(await duSite()).some((x) => x.id === t), (await offres()).some((x) => x.id === o), (await e.app.inject(`/api/public/offres/${o}`)).statusCode];
  assert.deepEqual(await surLeSite(), [true, true, 200]);
  const { action } = await e.demander('PATCH', `/types/${t}`, { masque: true });
  assert.deepEqual(await surLeSite(), [false, false, 404]);
  assert.equal((await e.surLeSite('/commandes', e.envoi(o, 2))).statusCode, 404);
  const { offre } = await e.demander('POST', '/offres', { typeId: t, eleveurId: e.eleveurs[0], stock: 3, prixEleveur: 3000, prixVente: 3500 }, 201);
  assert.equal(offre.enVente, false, 'l’espace sait que ce n’est pas sur le site');
  assert.equal(await e.stock(o), 12);
  await e.annuler(action);
  assert.deepEqual(await surLeSite(), [true, true, 200]);
});

test('ranger : le même ordre pour Babacar et pour le client', async () => {
  const ids = (await liste()).map((t) => t.id).reverse();
  await e.demander('POST', '/types/ranger', { ids });
  assert.deepEqual([(await liste()).map((t) => t.id), (await duSite()).map((t) => t.id)], [ids, ids]);
  await e.demander('POST', '/types/ranger', { ids: [ids[0], ids[0]] }, 400);
});

test('la photo d’un poulet n’est pas jetée par le ménage tant qu’elle sert', async () => {
  const nom = 'photo-de-poulet', url = `https://res.cloudinary.com/${nuage.compte.nuage}/image/upload/v1/volaille-link/${nom}.jpg`;
  await e.base.query(`INSERT INTO fichier (nom, genre) VALUES ($1, 'image')`, [nom]);
  const t = await e.nouveauType();
  await e.demander('PATCH', `/types/${t}`, { photoUrl: url });
  await e.base.query(`UPDATE action_annulable SET faite_le = now() - interval '1 hour'`);
  await faireLeMenage(e.base, nuage.compte);
  const reste = async () => (await e.base.query('SELECT 1 FROM fichier WHERE nom = $1', [nom])).rowCount;
  assert.equal(await reste(), 1);
  await e.demander('PATCH', `/types/${t}`, { photoUrl: null });
  await e.base.query(`UPDATE action_annulable SET faite_le = now() - interval '1 hour'`);
  await faireLeMenage(e.base, nuage.compte);
  assert.equal(await reste(), 0);
});

test('une page client ouverte apprend chaque changement de Babacar, sans rien d’autre', async () => {
  const r = await e.app.inject('/api/public/version');
  assert.deepEqual([r.statusCode, r.headers['cache-control'], Object.keys(r.json())], [200, 'no-store', ['version']]);
  const a = await version();
  await liste();
  await e.demander('POST', '/types', {}, 400);
  await e.app.inject({ method: 'POST', url: '/api/espace/types', payload: { nomFr: 'Intrus' }, headers: { origin: 'http://localhost:5173' } });
  assert.equal(await version(), a, 'lire, un refus ou un inconnu ne change rien');
  await e.offre(await e.nouveauType(), 5);
  assert.notEqual(await version(), a);
});

test('« Mes poulets » est fermé sans session', async () => {
  for (const [method, url] of [['GET', '/types'], ['POST', '/types'], ['PATCH', '/types/1'], ['POST', '/types/ranger'], ['POST', '/types/1/supprimer']] as const) assert.equal((await e.app.inject({ method, url: `/api/espace${url}`, headers: { origin: 'http://localhost:5173' } })).statusCode, 401, url);
});

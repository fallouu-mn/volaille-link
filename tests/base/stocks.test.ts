import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { jourDakar } from '../../partage/metier.ts';
import type { OffreEspace, OffrePublique } from '../../partage/modeles.ts';
import { creerApp } from '../../serveur/app.ts';
import { transaction, type Base } from '../../serveur/base.ts';
import { varier } from '../../serveur/stock.ts';
import { baseDeTest } from './preparer.ts';

let base: Base;
let app: FastifyInstance;
let eleveurId = 0;
const NUAGE = { nuage: 'nuage', cle: '1', secret: 's', api: 'http://127.0.0.1:9' };
const PHOTO = 'https://res.cloudinary.com/nuage/image/upload/v1/volaille-link/abc.jpg';
const dans = (jours: number): string => jourDakar(new Date(Date.now() + jours * 86_400_000));

const demander = async (method: 'GET' | 'POST' | 'PUT' | 'PATCH', url: string, payload?: object, attendu = 200) => {
  const r = await app.inject({ method, url: `/api/espace${url}`, cookies: { vl_session: 'jeton' }, headers: { origin: 'http://localhost:5173' }, ...(payload && { payload }) });
  assert.equal(r.statusCode, attendu, `${method} ${url} ${r.body}`);
  return r.json();
};
const nouvelle = async (plus: object = {}): Promise<OffreEspace & { action: number }> => {
  const r = await demander('POST', '/offres', { typeId: 1, eleveurId, stock: 50, prixEleveur: 3000, prixVente: 3500, ...plus }, 201);
  return { ...r.offre, action: r.action };
};
const lire = async (id: number): Promise<OffreEspace> => (await demander('GET', '/offres')).find((o: OffreEspace) => o.id === id);
const mouvements = async (id: number): Promise<[number, string][]> => (await base.query('SELECT variation, motif FROM mouvement_stock WHERE offre_id = $1 ORDER BY id', [id])).rows.map((m) => [m.variation, m.motif]);
const publiques = async (): Promise<OffrePublique[]> => (await app.inject('/api/public/offres')).json();
const annuler = (action: number, attendu = 200) => demander('POST', `/actions/${action}/annuler`, undefined, attendu);

before(async () => {
  base = await baseDeTest('stocks');
  app = await creerApp(base, { cloudinary: NUAGE });
  await base.query(`INSERT INTO administrateur (telephone, mot_de_passe) VALUES ('+221770001122', 'x')`);
  await base.query('INSERT INTO session (empreinte, administrateur_id) VALUES ($1, 1)', [createHash('sha256').update('jeton').digest('hex')]);
  await base.query(`INSERT INTO fichier (nom, genre) VALUES ('abc', 'image')`); // PHOTO, envoyée par Babacar
  eleveurId = (await demander('POST', '/eleveurs', { nom: 'ELEVEUR-SECRET', zone: 'Keur Massar', telephone: '77 111 22 33', adresse: 'ADRESSE-SECRETE', notes: 'NOTE-SECRETE' }, 201)).id;
});
after(async () => { await app?.close(); await base?.end(); });

test('toutes les routes de l’espace sont fermées sans session', async () => {
  for (const [method, url] of [['GET', 'eleveurs'], ['POST', 'eleveurs'], ['PUT', 'eleveurs/1'], ['GET', 'types'], ['POST', 'types'], ['GET', 'offres'], ['POST', 'offres'], ['PATCH', 'offres/1'], ['POST', 'offres/1/stock'],
    ['POST', 'offres/1/verifier'], ['POST', 'offres/1/arriver'], ['GET', 'photos'], ['POST', 'photos'], ['POST', 'vocal'], ['GET', 'babacar'], ['PATCH', 'babacar'], ['GET', 'fetes'], ['PATCH', 'fetes/KORITE'], ['POST', 'fetes/KORITE/activer'], ['POST', 'fetes/KORITE/arreter'], ['POST', 'fetes/KORITE/plus-tard'], ['GET', 'notifications'], ['POST', 'notifications'], ['DELETE', 'notifications'], ['POST', 'notifications/essai'], ['POST', 'actions/1/annuler']] as const)
    for (const debut of ['/api/espace/', '/%61pi/%65space/']) assert.equal((await app.inject({ method, url: debut + url, headers: { origin: 'http://localhost:5173' } })).statusCode, 401, `${method} ${debut}${url}`);
});

test('éleveurs : ajout, modification, numéro vérifié, annulation', async () => {
  const [e] = await demander('GET', '/eleveurs');
  assert.deepEqual([e.nom, e.telephone, e.adresse, e.zone, e.actif, e.poulets], ['ELEVEUR-SECRET', '+221771112233', 'ADRESSE-SECRETE', 'Keur Massar', true, 0]);
  const { action } = await demander('PUT', `/eleveurs/${eleveurId}`, { nom: 'ELEVEUR-SECRET', zone: 'Thiès', telephone: null });
  assert.deepEqual([(await demander('GET', '/eleveurs'))[0].zone, (await demander('GET', '/eleveurs'))[0].telephone], ['Thiès', null]);
  await annuler(action);
  assert.deepEqual([(await demander('GET', '/eleveurs'))[0].zone, (await demander('GET', '/eleveurs'))[0].telephone], ['Keur Massar', '+221771112233']);
  assert.match((await demander('POST', '/eleveurs', { nom: 'A', zone: 'B', telephone: '123' }, 400)).message, /mobile sénégalais/);
  for (const mauvais of [{ nom: 'A' }, { nom: ' ', zone: 'B' }, { nom: 'A', zone: 'B', intrus: 1 }]) await demander('POST', '/eleveurs', mauvais, 400);
  await demander('PUT', '/eleveurs/999', { nom: 'A', zone: 'B' }, 404);
  await annuler((await demander('POST', '/eleveurs', { nom: 'Erreur', zone: 'B' }, 201)).action);
  assert.equal((await demander('GET', '/eleveurs')).length, 1);
});

test('types : ajout, et pas de doublon', async () => {
  const a = await demander('POST', '/types', { nomFr: 'Poulet fumé' }, 201);
  assert.deepEqual(await demander('POST', '/types', { nomFr: ' poulet  FUMÉ ' }), { id: a.id, action: null });
  assert.equal((await demander('GET', '/types')).length, 5);
});

test('offre : visible sur le site, sans aucune donnée privée', async () => {
  const o = await nouvelle({ prixEleveur: 987651, prixVente: 987652, poids: '1,5 kg', photoUrl: PHOTO });
  assert.deepEqual(await mouvements(o.id), [[50, 'CREATION']]);
  for (const url of ['/api/public/offres', `/api/public/offres/${o.id}`]) {
    const r = await app.inject(url);
    assert.match(r.body, /Keur Massar/);
    assert.doesNotMatch(r.body, /SECRET|771112233|98765|prix|marge|eleveur/i, url);
  }
  await demander('PATCH', `/offres/${o.id}`, { visible: false });
  assert.ok(!(await publiques()).some((p) => p.id === o.id), 'cachée du site');
});

test('un prix de vente inférieur ou égal au prix de l’éleveur est refusé partout', async () => {
  for (const prixVente of [2999, 3000]) assert.match((await demander('POST', '/offres', { typeId: 1, eleveurId, stock: 5, prixEleveur: 3000, prixVente }, 400)).message, /plus haut/);
  const o = await nouvelle();
  await demander('PATCH', `/offres/${o.id}`, { prixVente: 3000 }, 400);
  await demander('PATCH', `/offres/${o.id}`, { prixEleveur: 3500 }, 400);
  await assert.rejects(base.query('UPDATE offre SET prix_vente = prix_eleveur WHERE id = $1', [o.id]), /prix_vente_au_dessus/);
  const { action } = await demander('PATCH', `/offres/${o.id}`, { prixEleveur: 3500, prixVente: 4000 });
  assert.deepEqual([(await lire(o.id)).prixEleveur, (await lire(o.id)).prixVente], [3500, 4000]);
  await annuler(action);
  assert.deepEqual([(await lire(o.id)).prixEleveur, (await lire(o.id)).prixVente], [3000, 3500]);
});

test('stock : chaque changement écrit un mouvement, et rien ne passe sous zéro', async () => {
  const o = await nouvelle();
  await demander('POST', `/offres/${o.id}/stock`, { variation: -3 });
  await demander('POST', `/offres/${o.id}/stock`, { stock: 60 });
  await demander('POST', `/offres/${o.id}/stock`, { stock: 60 });
  assert.match((await demander('POST', `/offres/${o.id}/stock`, { variation: -61 }, 409)).message, /plus assez/);
  assert.equal((await lire(o.id)).stock, 60);
  assert.deepEqual(await mouvements(o.id), [[50, 'CREATION'], [-3, 'CORRECTION'], [13, 'CORRECTION']]);
  for (const mauvais of [{}, { stock: null }, { stock: '5' }, { stock: -1 }, { stock: 1.5 }, { variation: 0 }, { stock: 5, variation: 1 }, { stock: 5, intrus: 1 }]) await demander('POST', `/offres/${o.id}/stock`, mauvais, 400);
  assert.equal((await lire(o.id)).stock, 60, 'une valeur vide ne met jamais le stock à zéro');
});

test('deux retraits en même temps : un seul passe, et le total des mouvements égale le stock', async () => {
  const o = await nouvelle();
  const r = await Promise.all([1, 2].map(() => app.inject({ method: 'POST', url: `/api/espace/offres/${o.id}/stock`, cookies: { vl_session: 'jeton' }, headers: { origin: 'http://localhost:5173' }, payload: { variation: -30 } })));
  assert.deepEqual(r.map((x) => x.statusCode).sort(), [200, 409]);
  // Et par la porte que prendront les commandes, sans le verrou de l'espace.
  const ventes = await Promise.allSettled([1, 2, 3].map(() => transaction(base, (c) => varier(c, o.id, -15, 'COMMANDE'))));
  assert.equal(ventes.filter((v) => v.status === 'fulfilled').length, 1);
  assert.equal((await lire(o.id)).stock, 5);
  assert.equal((await mouvements(o.id)).reduce((s, [v]) => s + v, 0), 5);
});

test('la jauge ne déborde jamais : la référence monte avec le stock', async () => {
  const o = await nouvelle();
  const { action } = await demander('POST', `/offres/${o.id}/stock`, { variation: 30 });
  assert.deepEqual([(await lire(o.id)).stock, (await lire(o.id)).stockReference], [80, 80]);
  await demander('POST', `/offres/${o.id}/stock`, { variation: -10 });
  assert.equal((await lire(o.id)).stockReference, 80, 'elle ne redescend pas avec le stock');
  await annuler(action);
  assert.deepEqual([(await lire(o.id)).stock, (await lire(o.id)).stockReference], [40, 50], 'annuler la remet');
  await base.query('UPDATE offre SET stock = 500 WHERE id = $1', [o.id]);
  assert.equal((await lire(o.id)).stockReference, 500, 'même par une autre requête');
});

test('annuler remet le stock, sans effacer une vente faite entre-temps', async () => {
  const o = await nouvelle();
  const { action } = await demander('POST', `/offres/${o.id}/stock`, { stock: 80 });
  await transaction(base, (c) => varier(c, o.id, -20, 'COMMANDE'));
  await annuler(action);
  assert.equal((await lire(o.id)).stock, 30);
  assert.deepEqual((await mouvements(o.id)).at(-1), [-30, 'CORRECTION']);
  assert.match((await annuler(action, 409)).message, /trop tard/);
  assert.equal((await lire(o.id)).stock, 30, 'une seule fois');
});

test('annuler refuse : après 30 secondes, si le stock passerait sous zéro, si le prix a encore changé', async () => {
  const o = await nouvelle();
  const vieille = (await demander('PATCH', `/offres/${o.id}`, { prixVente: 3600 })).action;
  await base.query(`UPDATE action_annulable SET faite_le = now() - interval '31 seconds' WHERE id = $1`, [vieille]);
  await annuler(vieille, 409);
  const ajout = (await demander('POST', `/offres/${o.id}/stock`, { variation: 20 })).action;
  await transaction(base, (c) => varier(c, o.id, -65, 'COMMANDE'));
  await annuler(ajout, 409);
  const prix = (await demander('PATCH', `/offres/${o.id}`, { prixVente: 3700 })).action;
  await demander('PATCH', `/offres/${o.id}`, { prixVente: 3800 });
  assert.match((await annuler(prix, 409)).message, /encore changé/);
  assert.deepEqual([(await lire(o.id)).stock, (await lire(o.id)).prixVente], [5, 3800]);
  assert.equal((await base.query('SELECT annulee_le FROM action_annulable WHERE id = $1', [prix])).rows[0].annulee_le, null, 'un refus n’écrit rien');
});

test('annuler un ajout le supprime, sauf s’il a déjà servi', async () => {
  const o = await nouvelle();
  await annuler(o.action);
  assert.equal(await lire(o.id), undefined);
  const p = await nouvelle();
  await base.query(`INSERT INTO client (nom, telephone, genre) VALUES ('A', '+221770000000', 'HOTEL') ON CONFLICT DO NOTHING`);
  await base.query(`INSERT INTO commande (client_id, offre_demandee_id, quantite, lieu, region) VALUES (1, $1, 5, 'Yoff', 'DAKAR')`, [p.id]);
  assert.match((await annuler(p.action, 409)).message, /déjà servi/);
  assert.deepEqual([(await lire(p.id)).stock, await mouvements(p.id)], [50, [[50, 'CREATION']]], 'rien n’est supprimé à moitié');
});

test('« Toujours bon » note la vérification du jour et s’annule', async () => {
  const o = await nouvelle();
  await base.query(`UPDATE offre SET stock_verifie_le = '2026-01-02T03:04:05.123456Z' WHERE id = $1`, [o.id]);
  const { action, offre } = await demander('POST', `/offres/${o.id}/verifier`);
  assert.equal(jourDakar(new Date(offre.stockVerifieLe)), jourDakar());
  await annuler(action);
  assert.equal((await lire(o.id)).stockVerifieLe, '2026-01-02T03:04:05.123Z');
});

test('arrivage : à sa date, il ne devient pas disponible tout seul et le site ne montre pas une date passée', async () => {
  const o = await nouvelle({ stock: 400, disponibleLe: dans(3) });
  const total = async () => (await publiques()).filter((p) => !p.disponibleLe).reduce((s, p) => s + p.stock, 0);
  const chezEleveur = async () => (await demander('GET', '/eleveurs'))[0].poulets;
  const [avant, poulets] = [await total(), await chezEleveur()];
  assert.equal((await publiques()).find((p) => p.id === o.id)?.disponibleLe, dans(3));

  await base.query('UPDATE offre SET disponible_le = $2 WHERE id = $1', [o.id, dans(0)]);
  assert.equal((await publiques()).find((p) => p.id === o.id)?.disponibleLe, dans(0), 'le jour même : encore un arrivage');
  assert.equal(await total(), avant);
  await base.query('UPDATE offre SET disponible_le = $2 WHERE id = $1', [o.id, dans(-1)]);
  assert.equal((await publiques()).find((p) => p.id === o.id), undefined, 'le lendemain : plus sur le site');
  assert.equal((await app.inject(`/api/public/offres/${o.id}`)).statusCode, 404);
  assert.deepEqual([await total(), await chezEleveur()], [avant, poulets]);
  assert.equal((await lire(o.id)).disponibleLe, dans(-1), 'Babacar la voit toujours');

  // Ni « Toujours bon » ni + et − ne remplacent la confirmation.
  await demander('POST', `/offres/${o.id}/verifier`, undefined, 409);
  await demander('POST', `/offres/${o.id}/stock`, { variation: 1 });
  assert.equal(await total(), avant);

  await demander('PATCH', `/offres/${o.id}`, { disponibleLe: dans(2) });
  assert.equal((await publiques()).find((p) => p.id === o.id)?.disponibleLe, dans(2), 'nouvelle date : de retour sur le site');

  const { action } = await demander('POST', `/offres/${o.id}/arriver`, { stock: 380 });
  assert.equal(await total(), avant + 380);
  assert.deepEqual((await mouvements(o.id)).at(-1), [-21, 'CORRECTION']);
  await demander('POST', `/offres/${o.id}/arriver`, { stock: 380 }, 409);
  await annuler(action);
  assert.deepEqual([(await lire(o.id)).stock, (await lire(o.id)).disponibleLe, await total()], [401, dans(2), avant]);
});

test('dates impossibles ou passées refusées, et une offre disponible ne redevient pas un arrivage', async () => {
  for (const disponibleLe of [dans(0), dans(-5), '2027-02-31', '2027-13-01', 'demain']) await demander('POST', '/offres', { typeId: 1, eleveurId, stock: 5, prixEleveur: 1, prixVente: 2, disponibleLe }, 400);
  await demander('PATCH', `/offres/${(await nouvelle()).id}`, { disponibleLe: dans(4) }, 409);
});

test('photo : seulement une adresse de notre dossier', async () => {
  await demander('POST', '/offres', { typeId: 1, eleveurId, stock: 5, prixEleveur: 1, prixVente: 2, photoUrl: 'https://pirate.example/a.jpg' }, 400);
  const o = await nouvelle({ photoUrl: PHOTO, photoIllustration: true });
  assert.deepEqual([o.photoUrl, o.photoIllustration], [PHOTO, true]);
  assert.equal((await demander('PATCH', `/offres/${o.id}`, { photoUrl: null })).offre.photoIllustration, false);
});

test('envoi de photo : fermé tant que Cloudinary est vide, et l’offre marche sans photo', async () => {
  const sans = await creerApp(base);
  const envoyer = (a: FastifyInstance, type: string, payload: Buffer) => a.inject({ method: 'POST', url: '/api/espace/photos', cookies: { vl_session: 'jeton' }, headers: { origin: 'http://localhost:5173', 'content-type': type }, payload });
  try {
    assert.deepEqual((await sans.inject({ url: '/api/espace/photos', cookies: { vl_session: 'jeton' } })).json(), { disponibles: false });
    const r = await envoyer(sans, 'image/jpeg', Buffer.from('x'));
    assert.deepEqual([r.statusCode, r.json()], [503, { message: 'Les photos seront bientôt disponibles.' }]);
    const offre = await sans.inject({ method: 'POST', url: '/api/espace/offres', cookies: { vl_session: 'jeton' }, headers: { origin: 'http://localhost:5173' }, payload: { typeId: 2, eleveurId, stock: 5, prixEleveur: 100, prixVente: 200 } });
    assert.deepEqual([offre.statusCode, offre.json().offre.photoUrl], [201, null]);
  } finally { await sans.close(); }
  assert.deepEqual(await demander('GET', '/photos'), { disponibles: true });
  assert.equal((await envoyer(app, 'image/jpeg', Buffer.from('faux'))).statusCode, 400);
  assert.equal((await envoyer(app, 'image/jpeg', Buffer.alloc(8 * 1024 * 1024 + 1))).statusCode, 413);
  assert.equal((await envoyer(app, 'image/svg+xml', Buffer.from('<svg/>'))).statusCode, 415);
});

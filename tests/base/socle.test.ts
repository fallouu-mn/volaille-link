import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { creerApp } from '../../serveur/app.ts';
import { migrer, transaction, type Base } from '../../serveur/base.ts';
import { baseDeTest } from './preparer.ts';

let base: Base;
let app: FastifyInstance;
before(async () => {
  base = await baseDeTest('socle');
  app = await creerApp(base);
  await base.query(`INSERT INTO eleveur (nom, telephone, adresse, zone, notes) VALUES ('ELEVEUR-SECRET', '+221771112233', 'ADRESSE-SECRETE', 'Keur Massar', 'NOTE-SECRETE')`);
  await base.query(`INSERT INTO offre (type_id, eleveur_id, poids, stock, stock_reference, prix_eleveur, prix_vente) VALUES (1, 1, '1,5 kg', 50, 50, 987651, 987652)`);
});
after(async () => { await app?.close(); await base?.end(); });

test('la santé répond', async () => assert.deepEqual((await app.inject('/api/public/sante')).json(), { ok: true }));

test('aucune réponse publique ne contient un prix ou un éleveur', async () => {
  for (const url of ['/api/public/offres', '/api/public/offres/1']) {
    const r = await app.inject(url);
    assert.equal(r.statusCode, 200, url);
    assert.match(r.body, /Keur Massar/);
    assert.doesNotMatch(r.body, /SECRET|771112233|98765|prix|marge|eleveur/i, url);
  }
});

test('une offre inconnue ou incorrecte ne montre rien de technique', async () => {
  assert.equal((await app.inject('/api/public/offres/999')).statusCode, 404);
  const r = await app.inject('/api/public/offres/abc');
  assert.equal(r.statusCode, 400);
  assert.deepEqual(Object.keys(r.json()), ['message']);
});

test('tout le reste est fermé sans connexion', async () => {
  for (const url of ['/api/espace/offres', '/api/moi', '/api/nimporte']) assert.equal((await app.inject(url)).statusCode, 401, url);
});

test('les migrations ne passent qu’une fois', async () => assert.deepEqual(await migrer(base), []));

test('quatre commandes de 30 en même temps sur un stock de 50 : une seule passe', async () => {
  const essais = await Promise.all(Array.from({ length: 4 }, () => transaction(base, async (c) =>
    (await c.query('UPDATE offre SET stock = stock - 30 WHERE id = 1 AND stock >= 30')).rowCount)));
  assert.deepEqual(essais.sort(), [0, 0, 0, 1]);
  assert.equal((await base.query('SELECT stock FROM offre WHERE id = 1')).rows[0].stock, 20);
});

test('la base refuse les erreurs graves', async () => {
  await assert.rejects(base.query('UPDATE offre SET stock = -1'));
  await base.query(`INSERT INTO client (nom, telephone, genre) VALUES ('A', '+221770000000', 'HOTEL')`);
  const { rows } = await base.query(`INSERT INTO commande (client_id, quantite, lieu, region) VALUES (1, 50, 'Yoff', 'DAKAR') RETURNING reference`);
  assert.equal(rows[0].reference, 'VL-0001');
  await assert.rejects(base.query('UPDATE commande SET livraison_client = 500'), /gratuite_a_dakar/);
  await assert.rejects(base.query(`UPDATE commande SET statut = 'CONFIRMEE'`), /prix_fixe/);
  await assert.rejects(base.query(`INSERT INTO avis (commande_id, texte, publie) VALUES (1, 'a', true)`), /avec_accord/);
});

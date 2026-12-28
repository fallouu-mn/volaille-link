import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { creerApp } from '../../serveur/app.ts';
import type { Base } from '../../serveur/base.ts';
import { creerCompte } from '../../serveur/connexion.ts';
import { preparerBase, type Essai } from '../../serveur/essai.ts';
import { baseDeTest } from './preparer.ts';

const MOT = 'poulet-bleu-du-lundi', ESSAI: Essai = { motDePasse: MOT, whatsapp: '+221770009999' }, ORIGINE = { origin: 'http://localhost' };
let base: Base, app: FastifyInstance;
before(async () => { base = await baseDeTest('essai'); });
after(async () => { await app?.close(); await base?.end(); });
const entrer = (mot: string, vers = '/', ip = '41.82.0.1') => app.inject({ method: 'POST', url: '/essai', headers: { ...ORIGINE, host: 'localhost', 'content-type': 'application/x-www-form-urlencoded' }, payload: new URLSearchParams({ mot, vers }).toString(), remoteAddress: ip });

test('la base d’essai se remplit une seule fois, jamais par-dessus autre chose, et le vrai site la refuse', async () => {
  await base.query(`INSERT INTO eleveur (nom, zone) VALUES ('Vrai', 'Thiès')`);
  await assert.rejects(preparerBase(base, ESSAI), /contient déjà des données/);
  assert.equal(await preparerBase(base, null), 'vraie');
  assert.deepEqual((await base.query('SELECT count(*)::int AS n FROM eleveur')).rows, [{ n: 1 }], 'rien n’a été ajouté');
  await base.query('DELETE FROM eleveur');
  assert.deepEqual([await preparerBase(base, ESSAI), await preparerBase(base, ESSAI)], ['remplie', 'prete']);
  assert.deepEqual((await base.query('SELECT whatsapp, essai FROM reglage')).rows, [{ whatsapp: '+221770009999', essai: true }]);
  assert.deepEqual((await base.query('SELECT count(*)::int AS n FROM avis')).rows, [{ n: 0 }], 'aucun faux avis');
  assert.ok((await base.query('SELECT 1 FROM offre_publique WHERE stock > 0')).rowCount! >= 6, 'les poulets inventés se voient sur le site');
  await assert.rejects(preparerBase(base, null), /version d’essai/);
});

test('sans le mot de passe, rien ne se lit : ni page, ni données, ni espace, et Google n’a rien à montrer', async () => {
  await creerCompte(base, '77 000 11 22', 'un-mot-de-passe-pour-l-espace');
  app = await creerApp(base, { essai: ESSAI, adresseSite: 'https://exemple.sn' });
  for (const url of ['/', '/poulets', '/offre/1', '/espace', '/espace/commandes', '/images/vivant.webp', '/assets/x.js', '/robots.txt', '/essai/adresse', '//ailleurs.com', '/%65ssai/adresse']) {
    const r = await app.inject({ url });
    assert.equal(r.statusCode, 401, url);
    assert.match(r.headers['x-robots-tag'] as string, /noindex/, url);
    assert.doesNotMatch(r.body, /Keur Massar|racine|<script|src=/, url);
  }
  for (const url of ['/api/public/accueil', '/api/public/offres', '/api/public/sante', '/api/espace/offres', '/api/moi', '/%61pi/public/offres']) { const r = await app.inject({ url }); assert.equal(r.statusCode, 401, url); assert.doesNotMatch(r.body, /Keur|poids/, url); }
  for (const url of ['/api/connexion', '/api/public/commandes']) assert.equal((await app.inject({ method: 'POST', url, headers: { ...ORIGINE, host: 'localhost' }, payload: {} })).statusCode, 401, url);
  // Un faux cookie n'ouvre rien.
  assert.equal((await app.inject({ url: '/', cookies: { vl_essai: MOT } })).statusCode, 401);
  // Ce que le téléphone va chercher seul pour l'écran d'accueil.
  for (const url of ['/espace.webmanifest', '/espace-sw.js', '/icones/espace-192.png']) { const r = await app.inject({ url }); assert.equal(r.statusCode, 200, url); assert.match(r.headers['x-robots-tag'] as string, /noindex/); }
  assert.notEqual((await app.inject({ url: '/icones/..%2findex.html' })).statusCode, 200);
});

test('avec le mot de passe, le site s’ouvre à la bonne page, avec son signe ; l’espace garde sa propre connexion', async () => {
  const bon = await entrer(MOT, '/espace?x=1'), cookie = bon.cookies.find((c) => c.name === 'vl_essai')!;
  assert.deepEqual([bon.statusCode, bon.headers.location, cookie.httpOnly, cookie.sameSite], [303, '/espace?x=1', true, 'Lax']);
  assert.ok(!JSON.stringify(bon.cookies).includes(MOT));
  const cookies = { vl_essai: cookie.value };
  const page = await app.inject({ url: '/', cookies });
  assert.equal(page.statusCode, 200);
  assert.match(page.body, /Essai : poulets inventés/); assert.match(page.headers['x-robots-tag'] as string, /noindex/);
  assert.ok((await app.inject({ url: '/api/public/offres', cookies })).json().length >= 6);
  assert.equal((await app.inject({ url: '/api/espace/offres', cookies })).statusCode, 401, 'l’espace demande encore sa connexion');
  assert.match((await app.inject({ url: '/essai/adresse', cookies, remoteAddress: '41.82.0.7' })).body, /le site voit <b>41\.82\.0\.7<\/b>/);
  const connexion = await app.inject({ method: 'POST', url: '/api/connexion', cookies, headers: { ...ORIGINE, host: 'localhost' }, payload: { telephone: '77 000 11 22', motDePasse: 'un-mot-de-passe-pour-l-espace' } });
  assert.equal(connexion.statusCode, 200, connexion.body);
  const reglages = (await app.inject({ url: '/api/espace/reglages', cookies: { ...cookies, vl_session: connexion.cookies.find((c) => c.name === 'vl_session')!.value } })).json();
  assert.equal(reglages.adresseSite, null, 'l’adresse d’essai ne va jamais sur la carte');
  // Changer le mot de passe ferme l'essai à tout le monde.
  const autre = await creerApp(base, { essai: { ...ESSAI, motDePasse: 'un-autre-mot-de-passe' } });
  assert.equal((await autre.inject({ url: '/', cookies })).statusCode, 401);
  await autre.close();
});

test('cinq mauvais mots de passe, puis il faut attendre ; et la page d’après reste chez nous', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await entrer('faux', '/', '41.82.0.2')).statusCode, 401);
  assert.equal((await entrer(MOT, '/', '41.82.0.2')).statusCode, 429, 'même avec le bon');
  assert.equal((await entrer(MOT, '/', '41.82.0.3')).statusCode, 303, 'les autres entrent toujours');
  for (const vers of ['//voleur.sn', 'https://voleur.sn', '/\\voleur.sn', 'javascript:alert(1)', '/<script>', '']) assert.equal((await entrer(MOT, vers, '41.82.0.4')).headers.location, '/', vers);
  assert.doesNotMatch((await entrer('faux', '"><script>x</script>', '41.82.0.5')).body, /<script>/);
  const sansOrigine = await app.inject({ method: 'POST', url: '/essai', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'https://voleur.sn' }, payload: `mot=${MOT}` });
  assert.equal(sansOrigine.statusCode, 403);
});

test('PROXYS : la page montre le bon chiffre, et une adresse inventée ne le change pas', async () => {
  // Comme en ligne : le visiteur, puis un intermédiaire public, puis un intermédiaire privé qui nous parle.
  const enLigne = await creerApp(base, { essai: ESSAI, derriereProxy: 2 }), CIEL = { host: 'essai.sn', 'x-forwarded-proto': 'https' };
  try {
    const demander = (liste: string, cookies = {}) => enLigne.inject({ url: '/essai/adresse', cookies, remoteAddress: '10.0.0.1', headers: { ...CIEL, 'x-forwarded-for': liste } });
    assert.equal((await demander('41.82.0.9, 172.70.1.1')).statusCode, 401, 'fermée aussi sans le mot de passe');
    const entree = await enLigne.inject({ method: 'POST', url: '/essai', remoteAddress: '10.0.0.1', headers: { ...CIEL, origin: 'https://essai.sn', 'x-forwarded-for': '41.82.0.9, 172.70.1.1', 'content-type': 'application/x-www-form-urlencoded' }, payload: `mot=${MOT}` });
    const cookies = { vl_essai: entree.cookies.find((c) => c.name === 'vl_essai')!.value };
    for (const liste of ['41.82.0.9, 172.70.1.1', '1.2.3.4, 41.82.0.9, 172.70.1.1', '<script>, 41.82.0.9, 172.70.1.1']) {
      const { body } = await demander(liste, cookies);
      assert.match(body, /<b>PROXYS = 2<\/b>\. Avec lui, le site voit <b>41\.82\.0\.9<\/b>/, liste);
      assert.match(body, /<td>1<\/td><td>172\.70\.1\.1<\/td><\/tr><tr><td>2<\/td><td>41\.82\.0\.9<\/td>/, liste);
      assert.doesNotMatch(body, /<script>/);
    }
  } finally { await enLigne.close(); }
});

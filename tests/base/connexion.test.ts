import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { creerApp } from '../../serveur/app.ts';
import type { Base } from '../../serveur/base.ts';
import { changerMotDePasse, creerCompte } from '../../serveur/connexion.ts';
import { baseDeTest } from './preparer.ts';

const NUMERO = '+221770001122';
const hasard = (): string => `Test-${randomBytes(12).toString('hex')}`;
const MAISON = 'http://localhost:5173';
let motDePasse = hasard();
let base: Base;
let app: FastifyInstance; // comme sur le PC
let enLigne: FastifyInstance; // comme chez l'hébergeur, derrière 2 intermédiaires

const avecEspace = async (derriereProxy: number): Promise<FastifyInstance> => {
  const a = await creerApp(base, { derriereProxy });
  a.get('/api/espace/essai', async () => ({ secret: 'PRIVE' }));
  a.post('/api/espace/essai', async () => ({ secret: 'PRIVE' }));
  a.get('/oubliee', async () => ({ secret: 'PRIVE' }));
  return a;
};
before(async () => {
  base = await baseDeTest('connexion');
  app = await avecEspace(0);
  enLigne = await avecEspace(2);
});
beforeEach(async () => { await base?.query('DELETE FROM essai_connexion'); });
after(async () => { await app?.close(); await enLigne?.close(); await base?.end(); });

const connexion = (mdp: string, { telephone = NUMERO, ip = '127.0.0.1' } = {}) =>
  app.inject({ method: 'POST', url: '/api/connexion', remoteAddress: ip, headers: { origin: MAISON }, payload: { telephone, motDePasse: mdp } });
const entrer = async (): Promise<Record<string, string>> => {
  const r = await connexion(motDePasse);
  assert.equal(r.statusCode, 200, r.body);
  return { vl_session: r.cookies[0]!.value };
};
/** Par l'hébergeur : le visiteur envoie `faux`, puis chaque intermédiaire ajoute l'adresse qu'il voit. */
const parInternet = (visiteur: string, faux: string, mdp = 'faux-mot-de-passe', plus: Record<string, string> = {}) => enLigne.inject({ method: 'POST', url: '/api/connexion', remoteAddress: '10.0.0.7',
  headers: { host: 'volaille.example', origin: 'https://volaille.example', 'x-forwarded-for': `${faux ? `${faux}, ` : ''}${visiteur}, 172.70.1.1`, ...plus }, payload: { telephone: NUMERO, motDePasse: mdp } });

test('le compte est refusé si le mot de passe manque, est court ou contient le numéro', async () => {
  await assert.rejects(creerCompte(base, NUMERO, undefined), /ADMIN_MOT_DE_PASSE/);
  await assert.rejects(creerCompte(base, NUMERO, 'court'), /12 caractères/);
  await assert.rejects(creerCompte(base, NUMERO, 'babacar 77 000 11 22'), /numéro/);
  await assert.rejects(creerCompte(base, 'abc', motDePasse), /ADMIN_TELEPHONE/);
  assert.equal((await base.query('SELECT 1 FROM administrateur')).rowCount, 0);
});

test('le compte est créé une seule fois, avec un mot de passe haché', async () => {
  assert.equal(await creerCompte(base, '77 000 11 22', motDePasse), true);
  assert.equal(await creerCompte(base, '+221771111111', hasard()), false);
  const { rows } = await base.query('SELECT telephone, mot_de_passe FROM administrateur');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].telephone, NUMERO);
  assert.match(rows[0].mot_de_passe, /^scrypt\$/);
  assert.ok(!rows[0].mot_de_passe.includes(motDePasse));
});

test('bon mot de passe : la session ouvre l’espace, et la base ne garde que son empreinte', async () => {
  const r = await connexion(motDePasse, { telephone: '77 000 11 22' });
  assert.equal(r.statusCode, 200);
  const cookie = r.cookies[0]!;
  assert.deepEqual([cookie.name, cookie.httpOnly, cookie.sameSite, cookie.path, cookie.secure], ['vl_session', true, 'Lax', '/', undefined]);
  for (const url of ['/api/moi', '/api/espace/essai']) assert.equal((await app.inject({ url, cookies: { vl_session: cookie.value } })).statusCode, 200, url);
  assert.ok(!JSON.stringify((await base.query('SELECT empreinte FROM session')).rows).includes(cookie.value));
});

test('mauvais mot de passe et numéro inconnu : exactement la même réponse', async () => {
  const mauvais = await connexion(hasard());
  assert.equal(mauvais.statusCode, 401);
  assert.deepEqual(mauvais.json(), { message: 'Numéro ou mot de passe incorrect.' });
  assert.equal(mauvais.cookies.length, 0);
  for (const telephone of ['+221779999999', 'abc', '']) {
    const inconnu = await connexion(motDePasse, { telephone });
    assert.deepEqual([inconnu.statusCode, inconnu.body], [mauvais.statusCode, mauvais.body], telephone);
  }
});

test('5 erreurs : cette adresse est bloquée 15 minutes, même avec le bon mot de passe, les autres non', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await connexion(hasard(), { ip: '41.82.0.1' })).statusCode, 401);
  assert.equal((await connexion(motDePasse, { ip: '41.82.0.1' })).statusCode, 429);
  assert.equal((await connexion(motDePasse, { ip: '41.82.0.2' })).statusCode, 200);
  await base.query(`UPDATE essai_connexion SET dernier_le = now() - interval '14 minutes'`);
  assert.equal((await connexion(motDePasse, { ip: '41.82.0.1' })).statusCode, 429, 'insister ne change rien');
  await base.query(`UPDATE essai_connexion SET dernier_le = dernier_le - interval '2 minutes'`);
  assert.equal((await connexion(motDePasse, { ip: '41.82.0.1' })).statusCode, 200, 'après 15 minutes');
});

test('20 essais envoyés tous ensemble : 5 vérifiés, pas un de plus', async () => {
  const codes = (await Promise.all(Array.from({ length: 20 }, () => connexion(hasard(), { ip: '41.82.0.3' })))).map((r) => r.statusCode);
  assert.deepEqual([codes.filter((c) => c === 401).length, codes.filter((c) => c === 429).length], [5, 15]);
});

test('un faux X-Forwarded-For ne contourne pas le blocage', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await parInternet('41.82.0.9', `1.2.3.${i}`)).statusCode, 401);
  for (const faux of ['', '9.9.9.9', '9.9.9.9, 8.8.8.8, 10.0.0.1', '10.0.0.7, 172.70.1.1']) assert.equal((await parInternet('41.82.0.9', faux, motDePasse)).statusCode, 429, faux);
  assert.deepEqual((await base.query('SELECT adresse FROM essai_connexion')).rows, [{ adresse: '41.82.0.9' }]);
  assert.equal((await parInternet('41.82.0.10', '', motDePasse)).statusCode, 200, 'un autre visiteur entre');
});

test('sur le PC, X-Forwarded-For est ignoré', async () => {
  await app.inject({ method: 'POST', url: '/api/connexion', headers: { origin: MAISON, 'x-forwarded-for': '1.2.3.4' }, payload: { telephone: NUMERO, motDePasse: 'x' } });
  assert.deepEqual((await base.query('SELECT adresse FROM essai_connexion')).rows, [{ adresse: '127.0.0.1' }]);
});

test('30 adresses en même temps : que des refus propres, et le serveur répond toujours', async () => {
  const essais = Promise.all(Array.from({ length: 30 }, (_, i) => connexion(hasard(), { ip: `41.83.0.${i + 1}` })));
  assert.equal((await app.inject('/api/public/sante')).statusCode, 200);
  const codes = (await essais).map((r) => r.statusCode);
  assert.ok(codes.every((c) => c === 401 || c === 503), String(codes));
  assert.equal((await connexion(motDePasse)).statusCode, 200);
});

test('l’espace est fermé sans session, même si l’adresse est déguisée', async () => {
  const deguisements = ['/api/espace/essai', '/%61pi/espace/essai', '/api/%65space/essai', '/%61%70%69/%65%73%70%61%63%65/essai', '/api/espace/ess%61i', '/%61pi/moi', '/api/espace/essai?x=/api/public/', '/oubliee', '/%6Fubliee',
    '/api%2Fespace/essai', '//api/espace/essai', '/API/espace/essai', '/api/public/../espace/essai', '/api/public/%2e%2e/espace/essai', '/api/espace/essai/', '/api/espace/essai;a'];
  for (const url of deguisements) for (const a of [app, enLigne]) for (const cookies of [{}, { vl_session: 'faux' }]) {
    const r = await a.inject({ url, cookies: cookies as Record<string, string> });
    assert.doesNotMatch(r.body, /PRIVE|"connecte"/, url);
  }
  for (const url of deguisements.slice(0, 9)) assert.equal((await app.inject(url)).statusCode, 401, url);
  // Le test sert à quelque chose : avec une session, ces mêmes adresses déguisées atteignent bien la route.
  const cookies = await entrer();
  assert.match((await app.inject({ url: '/%61pi/%65space/essai', cookies })).body, /PRIVE/);
});

test('une écriture depuis une autre origine est refusée, même avec la session', async () => {
  const cookies = await entrer();
  const ecrire = (a: FastifyInstance, host: string, origin?: string) => a.inject({ method: 'POST', url: '/api/espace/essai', cookies, headers: { host, ...(origin && { origin }) } }).then((r) => r.statusCode);
  for (const o of [undefined, 'null', 'https://pirate.example', 'http://localhost:5174', 'http://localhost:5173.pirate.example']) assert.equal(await ecrire(app, 'localhost:5173', o), 403, o);
  assert.equal(await ecrire(app, '127.0.0.1:8081', MAISON), 200, 'le site de développement');
  assert.equal(await ecrire(app, 'localhost:8081', 'http://localhost:8081'), 200, 'le site construit sur le PC');
  assert.equal((await app.inject({ method: 'POST', url: '/api/connexion', headers: { origin: 'https://pirate.example' }, payload: { telephone: NUMERO, motDePasse } })).statusCode, 403);
});

test('en ligne : localhost:5173 est refusé, seule notre adresse en https passe, et le cookie est Secure', async () => {
  const cookies = await entrer();
  const ecrire = (host: string, origin: string) => enLigne.inject({ method: 'POST', url: '/api/espace/essai', cookies, headers: { host, origin } }).then((r) => r.statusCode);
  assert.equal(await ecrire('volaille.example', MAISON), 403);
  assert.equal(await ecrire('localhost:5173', MAISON), 403);
  assert.equal(await ecrire('volaille.example', 'http://volaille.example'), 403);
  assert.equal(await ecrire('volaille.example', 'https://volaille.example'), 200);
  assert.equal((await parInternet('41.82.0.20', '', motDePasse)).cookies[0]!.secure, true);
});

test('déconnexion : l’ancien cookie ne marche plus', async () => {
  const cookies = await entrer();
  assert.equal((await app.inject({ method: 'POST', url: '/api/deconnexion', cookies, headers: { origin: MAISON } })).statusCode, 200);
  assert.equal((await app.inject({ url: '/api/moi', cookies })).statusCode, 401);
});

test('une session dure 30 jours après la dernière visite', async () => {
  const cookies = await entrer();
  await base.query(`UPDATE session SET vue_le = now() - interval '29 days'`);
  const r = await app.inject({ url: '/api/moi', cookies });
  assert.deepEqual([r.statusCode, r.cookies[0]?.maxAge], [200, 30 * 86_400], 'prolongée');
  await base.query(`UPDATE session SET vue_le = now() - interval '31 days'`);
  assert.equal((await app.inject({ url: '/api/moi', cookies })).statusCode, 401);
});

test('changer le mot de passe ferme toutes les sessions et garde les mêmes règles', async () => {
  await base.query('DELETE FROM session');
  const telephone = await entrer(), ordinateur = await entrer();
  await assert.rejects(changerMotDePasse(base, 'court'), /12 caractères/);
  await assert.rejects(changerMotDePasse(base, 'babacar 77 000 11 22'), /numéro/);
  assert.equal((await app.inject({ url: '/api/moi', cookies: telephone })).statusCode, 200, 'un refus ne ferme rien');
  const ancien = motDePasse;
  motDePasse = hasard();
  assert.equal(await changerMotDePasse(base, motDePasse), 2);
  for (const cookies of [telephone, ordinateur]) assert.equal((await app.inject({ url: '/api/moi', cookies })).statusCode, 401);
  assert.equal((await connexion(ancien)).statusCode, 401);
  await entrer();
});

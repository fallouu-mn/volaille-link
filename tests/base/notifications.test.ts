import assert from 'node:assert/strict';
import { createECDH, createHash } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import { creerNotifications, type Message, type Notifications } from '../../serveur/notifications.ts';
import { creerCles, type Vapid } from '../../serveur/push.ts';
import { dechiffrer } from '../dechiffrer.ts';
import { ouvrirEspace } from './espace.ts';

// Un faux service de notifications : il garde ce qu'il reçoit, et chaque faux téléphone déchiffre avec sa propre clé, comme un vrai.
const VAPID: Vapid = { ...creerCles(), contact: 'mailto:essai@exemple.sn' };
let e: Awaited<ReturnType<typeof ouvrirEspace>>, n: Notifications;
const recus: { adresse: string; corps: Buffer }[] = [], codes = new Map<string, number[]>();
const service = (async (u: string, o: RequestInit) => { recus.push({ adresse: u, corps: Buffer.from(o.body as Uint8Array) }); const l = codes.get(u) ?? []; return new Response(null, { status: (l.length > 1 ? l.shift() : l[0]) ?? 201 }); }) as unknown as typeof fetch;
before(async () => { e = await ouvrirEspace('notifications', null, (base) => (n = creerNotifications(base, VAPID, { vers: service, reessai: 1 }))); });
after(async () => { await n?.finir(); await e?.fermer(); });

const telephone = (nom: string) => { const p = createECDH('prime256v1'); p.generateKeys(); const secret = createHash('md5').update(nom).digest(); return { prive: p.getPrivateKey(), secret, a: { adresse: `https://fcm.googleapis.com/fcm/send/${nom}`, cle: p.getPublicKey().toString('base64url'), secret: secret.toString('base64url') } }; };
const abonner = async (nom: string) => { const t = telephone(nom); await e.demander('POST', '/notifications', t.a, 201); return t; };
const lus = async (t: ReturnType<typeof telephone>): Promise<Message[]> => { await n.finir(); return recus.filter((r) => r.adresse === t.a.adresse).map((r) => JSON.parse(dechiffrer(r.corps, t.prive, t.secret)) as Message); };
/** Une offre qui n'a plus rien : le serveur refuse d'en créer une vide. */
const offreVide = async (type: number): Promise<number> => { const o = await e.offre(type, 5); await e.demander('POST', `/offres/${o}/stock`, { stock: 0 }); return o; };
const appareils = async (): Promise<number> => (await e.demander('GET', '/notifications')).appareils;
beforeEach(async () => { await n.finir(); await e.base.query('DELETE FROM abonnement_notification'); recus.length = 0; codes.clear(); });

test('une demande du site prévient Babacar une seule fois, sans nom, ni numéro, ni prix, ni lieu exact', async () => {
  const type = await e.nouveauType(), o = await e.offre(type, 500), t = await abonner('un'), deux = await abonner('deux');
  const envoi = e.envoi(o, 60, { nom: 'CLIENT-SECRET', lieu: 'RUE-SECRETE, Yoff', telephone: '77 111 22 33' });
  const r = await e.surLeSite('/commandes', envoi);
  assert.equal(r.statusCode, 201, r.body);
  const [m, ...autres] = await lus(t);
  assert.deepEqual([m!.titre, autres.length], ['Nouvelle demande', 0]);
  assert.match(m!.texte, /^60 poulets, Type \d+, à livrer à Dakar\.$/);
  assert.match(m!.ou, /^\/espace\/commandes\?commande=\d+$/);
  assert.equal((await lus(deux)).length, 1, 'chaque appareil la reçoit');
  assert.doesNotMatch(JSON.stringify(m), /SECRET|1112233|111 22 33|3[05]00|CFA/);
  // Le même envoi, refait par un téléphone sans réseau, ne sonne pas deux fois.
  assert.equal((await e.surLeSite('/commandes', envoi)).statusCode, 201);
  assert.equal((await lus(t)).length, 1);
  // Une commande que Babacar écrit lui-même ne le prévient pas.
  await e.commander(type, 5);
  assert.equal((await lus(t)).length, 1);
});

test('« Prévenez-moi » prévient Babacar, et pas deux fois pour la même personne', async () => {
  const o = await offreVide(await e.nouveauType()), t = await abonner('un'), demande = { nom: 'CLIENT-SECRET', telephone: '77 111 22 44', langue: 'fr', site: '' };
  for (let i = 0; i < 2; i++) assert.equal((await e.surLeSite(`/offres/${o}/attentes`, demande)).statusCode, 201);
  const l = await lus(t);
  assert.deepEqual(l.map((m) => m.titre), ['Un client attend des poulets']);
  assert.doesNotMatch(JSON.stringify(l), /SECRET|1112244|Modou/);
});

test('un service en panne, lent ou fâché n’empêche jamais une commande', async () => {
  const o = await e.offre(await e.nouveauType(), 500), casse = await abonner('casse'), parti = await abonner('parti'), revient = await abonner('revient'), bon = await abonner('bon');
  codes.set(casse.a.adresse, [500]); codes.set(parti.a.adresse, [410]); codes.set(revient.a.adresse, [503, 201]);
  assert.equal((await e.surLeSite('/commandes', e.envoi(o, 3))).statusCode, 201);
  await n.finir();
  const combien = (t: typeof bon) => recus.filter((r) => r.adresse === t.a.adresse).length;
  assert.deepEqual([casse, parti, revient, bon].map(combien), [2, 1, 2, 1], 'un seul nouvel essai après une panne');
  assert.equal(await appareils(), 3, 'le téléphone parti est oublié, celui en panne est gardé');
});

test('l’abonnement est vérifié, se remplace sans doublon, et suit la session', async () => {
  const t = await abonner('un');
  await e.demander('POST', '/notifications', { ...telephone('un').a }, 201);
  assert.equal(await appareils(), 1);
  for (const faux of [{ ...t.a, adresse: 'https://voleur.sn/x' }, { ...t.a, adresse: 'http://127.0.0.1/x' }, { ...t.a, cle: 'x' }, { ...t.a, plus: 1 }, { adresse: t.a.adresse }]) await e.demander('POST', '/notifications', faux, 400);
  for (let i = 0; i < 11; i++) await abonner(`t${i}`);
  assert.equal(await appareils(), 10, 'dix appareils au plus, les plus récents');
  await e.demander('DELETE', '/notifications', { adresse: telephone('t10').a.adresse });
  assert.equal(await appareils(), 9);
  await e.base.query('INSERT INTO session (empreinte, administrateur_id) VALUES ($1, 1)', [createHash('sha256').update('autre').digest('hex')]);
  const autre = await e.app.inject({ method: 'POST', url: '/api/espace/notifications', cookies: { vl_session: 'autre' }, headers: { origin: 'http://localhost:5173' }, payload: telephone('perdu').a });
  assert.equal(autre.statusCode, 201);
  await e.app.inject({ method: 'POST', url: '/api/deconnexion', cookies: { vl_session: 'autre' }, headers: { origin: 'http://localhost:5173' } });
  assert.equal((await e.base.query(`SELECT 1 FROM abonnement_notification WHERE adresse LIKE '%perdu'`)).rowCount, 0, 'déconnecté : il ne reçoit plus rien');
});

test('l’essai va à un seul appareil, et dit la vérité quand il ne part pas', async () => {
  const t = await abonner('un'), autre = await abonner('deux'), essai = (attendu: number) => e.demander('POST', '/notifications/essai', { adresse: t.a.adresse }, attendu);
  await essai(200);
  assert.deepEqual([(await lus(t)).map((m) => m.titre), (await lus(autre)).length], [['Ça marche'], 0]);
  codes.set(t.a.adresse, [403]); assert.match((await essai(502)).message, /clés/);
  codes.set(t.a.adresse, [500]); assert.match((await essai(502)).message, /ne répond pas/);
  codes.set(t.a.adresse, [404]); assert.match((await essai(409)).message, /plus enregistré/);
  await essai(409);
});

test('le rappel du matin : une seule fois par jour, avec le bon nombre, et rien s’il n’y a rien à vérifier', async () => {
  await e.base.query('UPDATE offre SET stock_verifie_le = now()');
  const t = await abonner('un'), oublier = () => e.base.query('UPDATE reglage SET rappel_envoye_le = NULL');
  assert.equal(await n.rappeler(), false, 'tout est vérifié');
  assert.equal((await lus(t)).length, 0);
  const type = await e.nouveauType(), hier = await e.offre(type, 40), vide = await offreVide(type);
  await e.offre(type, 10);
  await e.base.query(`UPDATE offre SET stock_verifie_le = now() - interval '1 day' WHERE id = ANY($1)`, [[hier, vide]]);
  await oublier();
  // Deux serveurs au même moment, pendant une mise à jour : un seul envoie.
  assert.deepEqual((await Promise.all([n.rappeler(), n.rappeler()])).sort(), [false, true]);
  assert.deepEqual((await lus(t)).map((m) => [m.texte, m.ou]), [['Un stock à vérifier ce matin.', '/espace?verifier=1']]);
  assert.equal(await n.rappeler(), false, 'déjà parti aujourd’hui');
  await e.demander('POST', `/offres/${hier}/verifier`);
  await oublier();
  assert.equal(await n.rappeler(), false);
});

test('l’heure du rappel se change, s’annule, et refuse une heure impossible', async () => {
  const lire = async () => (await e.demander('GET', '/reglages')).rappelA;
  assert.equal(await lire(), '07:30');
  const { action } = await e.demander('PATCH', '/reglages', { rappelA: '06:05' });
  assert.equal(await lire(), '06:05');
  await e.annuler(action);
  assert.equal(await lire(), '07:30');
  for (const rappelA of ['24:00', '7:30', '07:60', '', '07:30:00', null]) await e.demander('PATCH', '/reglages', { rappelA }, 400);
});

test('sans session, aucune de ces adresses ne répond, et sans clés le serveur le dit', async () => {
  for (const [method, url] of [['GET', ''], ['POST', ''], ['DELETE', ''], ['POST', '/essai']] as const) assert.equal((await e.app.inject({ method, url: `/api/espace/notifications${url}`, headers: { origin: 'http://localhost:5173' }, ...(method !== 'GET' && { payload: telephone('x').a }) })).statusCode, 401, `${method} ${url}`);
  assert.equal((await e.demander('GET', '/reglages')).cleNotifications, VAPID.publique);
  const sans = creerNotifications(e.base, null, { vers: service });
  sans.nouvelleDemande(1); await sans.finir();
  assert.deepEqual([sans.cle, await sans.rappeler(), recus.length], [null, false, 0]);
});

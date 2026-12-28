import assert from 'node:assert/strict';
import { createECDH, verify } from 'node:crypto';
import { test } from 'node:test';
import { dechiffrer } from './dechiffrer.ts';
import { abonnementPermis, chiffrer, creerCles, enCle, lireVapid, pousser, signer, type Vapid } from '../serveur/push.ts';

const b64 = (s: string): Buffer => Buffer.from(s, 'base64url');
// L'exemple complet de la norme RFC 8291, annexe A.
const NORME = { message: 'When I grow up, I want to be a watermelon', prive: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', sel: 'DGv6ra1nlYgDCS1FRnbzlw', cle: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', secret: 'BTBZMqHH6r4Tts7J_aSIgg',
  tete: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', corps: '8pfeW0KbunFT06SuDKoJH9Ql87S1QUrdirN6GcG7sFz1y1sqLgVi1VhjVkHsUoEsbI_0LpXMuGvnzQ' };

const telephone = () => { const p = createECDH('prime256v1'); p.generateKeys(); return { prive: p.getPrivateKey(), secret: Buffer.from('0123456789abcdef'), a: { adresse: 'https://fcm.googleapis.com/fcm/send/abc', cle: p.getPublicKey().toString('base64url'), secret: Buffer.from('0123456789abcdef').toString('base64url') } }; };
const VAPID: Vapid = { ...creerCles(), contact: 'mailto:essai@exemple.sn' };

test('le chiffrement donne exactement l’exemple de la norme', () => {
  assert.equal(chiffrer(NORME.message, NORME, { prive: b64(NORME.prive), sel: b64(NORME.sel) }).toString('base64url'), Buffer.concat([b64(NORME.tete), b64(NORME.corps)]).toString('base64url'));
});

test('seul le téléphone lit le message, et deux envois ne se ressemblent pas', () => {
  const t = telephone(), un = chiffrer('60 poulets fermiers à livrer', t.a), deux = chiffrer('60 poulets fermiers à livrer', t.a);
  assert.equal(dechiffrer(un, t.prive, t.secret), '60 poulets fermiers à livrer');
  assert.notDeepEqual(un, deux);
  assert.throws(() => dechiffrer(un, telephone().prive, t.secret));
  assert.ok(!un.includes('poulets'));
});

test('la signature est juste, pour un seul service, et dure moins de 24 heures', () => {
  const m = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/.exec(signer('https://web.push.apple.com/QKd/x?y=1', VAPID, 1_000_000_000_000))!;
  assert.ok(verify('sha256', Buffer.from(`${m[1]}.${m[2]}`), { key: enCle(m[4]!), dsaEncoding: 'ieee-p1363' }, b64(m[3]!)));
  assert.deepEqual(JSON.parse(b64(m[1]!).toString()), { typ: 'JWT', alg: 'ES256' });
  assert.deepEqual(JSON.parse(b64(m[2]!).toString()), { aud: 'https://web.push.apple.com', exp: 1_000_000_000 + 12 * 3600, sub: 'mailto:essai@exemple.sn' });
});

test('seuls les vrais services de notification sont appelés', () => {
  const { a } = telephone();
  for (const adresse of ['https://fcm.googleapis.com/fcm/send/abc', 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/x', 'https://wns2-par02p.notify.windows.com/w/?token=x']) assert.ok(abonnementPermis({ ...a, adresse }), adresse);
  for (const adresse of ['http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.voleur.sn/x', 'https://127.0.0.1/x', 'https://localhost/x', 'https://fcm.googleapis.com:8443/x', 'https://moi@fcm.googleapis.com/x', 'https://voleur.sn/push.apple.com', 'https://xpush.apple.com/x', 'x', `https://web.push.apple.com/${'x'.repeat(700)}`]) assert.ok(!abonnementPermis({ ...a, adresse }), adresse);
  assert.ok(!abonnementPermis({ ...a, cle: 'abc' }) && !abonnementPermis({ ...a, secret: 'abc' }));
});

test('les clés du serveur : absentes, justes ou mal copiées', () => {
  const bon = { VAPID_PUBLIC: VAPID.publique, VAPID_PRIVATE: VAPID.privee, VAPID_CONTACT: VAPID.contact };
  assert.deepEqual([lireVapid({}), lireVapid({ VAPID_PUBLIC: '', VAPID_PRIVATE: ' ' }), lireVapid(bon)], [null, null, VAPID]);
  for (const faux of [{ VAPID_PRIVATE: '' }, { VAPID_PRIVATE: creerCles().privee }, { VAPID_PUBLIC: VAPID.publique.slice(1) }, { VAPID_CONTACT: 'moi' }, { VAPID_CONTACT: '' }]) assert.equal(lireVapid({ ...bon, ...faux }), undefined);
  for (let i = 0; i < 300; i++) { const c = creerCles(); assert.equal(b64(c.privee).length, 32); }
});

test('la réponse du service est bien comprise, et une panne ne lève jamais d’erreur', async () => {
  const { a, prive, secret } = telephone(), vus: Request[] = [];
  const service = (code: number) => (async (u: string, o: RequestInit) => { vus.push(new Request(u, o)); return new Response(null, { status: code }); }) as unknown as typeof fetch;
  for (const [code, attendu] of [[201, 'parti'], [200, 'parti'], [404, 'fini'], [410, 'fini'], [429, 'panne'], [500, 'panne'], [503, 'panne'], [400, 'refus'], [403, 'refus'], [413, 'refus']] as const) assert.equal(await pousser(a, 'x', 60, VAPID, service(code)), attendu, String(code));
  assert.equal(await pousser(a, 'x', 60, VAPID, (async () => { throw new Error('coupé'); }) as unknown as typeof fetch), 'panne');
  assert.equal(await pousser({ ...a, cle: 'abc' }, 'x', 60, VAPID, service(201)), 'panne');
  const r = vus[0]!;
  assert.deepEqual([r.method, r.headers.get('ttl'), r.headers.get('content-encoding'), r.headers.get('urgency')], ['POST', '60', 'aes128gcm', 'high']);
  assert.equal(dechiffrer(Buffer.from(await r.arrayBuffer()), prive, secret), 'x');
});

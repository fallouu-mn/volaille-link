import assert from 'node:assert/strict';
import { test } from 'node:test';
import { direProxys } from '../serveur/adresse.ts';
import { creerApp } from '../serveur/app.ts';
import type { Base } from '../serveur/base.ts';

// Une demande à l'API qui ne lit jamais la base : son numéro d'offre est refusé avant.
const base = { query: () => { throw new Error('La base ne doit pas être lue'); } } as unknown as Base, url = '/api/public/offres/x';
const AWA = '41.82.1.2', MODOU = '41.82.1.3', CF = '172.70.1.1', INTERNE = '10.0.0.9', DIRECT = '10.0.0.5';
/** Le trajet réel : ce que le visiteur invente, puis son adresse, puis deux intermédiaires, et le dernier nous parle. */
const visite = (qui: string, invente = '') => ({ url, remoteAddress: DIRECT, headers: { 'x-forwarded-for': `${invente && `${invente}, `}${qui}, ${CF}, ${INTERNE}`, 'cf-connecting-ip': qui } });

test('la mesure de PROXYS : le bon chiffre, jamais une adresse', () => {
  const dire = (regle: number, liste: string | undefined, qui: string | undefined = AWA, direct = DIRECT) => direProxys(regle, direct, liste, qui);
  const vraie = `${AWA}, ${CF}, ${INTERNE}`;
  assert.equal(dire(1, vraie), 'PROXYS : 1, ce n’est PAS le bon chiffre. Écrivez 3.');
  assert.equal(dire(5, vraie), 'PROXYS : 5, ce n’est PAS le bon chiffre. Écrivez 3.');
  assert.equal(dire(3, vraie), 'PROXYS : 3, c’est le bon chiffre.');
  assert.equal(dire(1, AWA), 'PROXYS : 1, c’est le bon chiffre.');
  // Sa propre adresse inventée au début ne trompe pas la mesure, même plusieurs fois.
  assert.equal(dire(3, `${AWA}, ${AWA}, 8.8.8.8, ${vraie}`), 'PROXYS : 3, c’est le bon chiffre.');
  assert.equal(dire(2, `2001:db8:1:2::9, ${CF}`, '2001:DB8:1:2:0:0:0:9'), 'PROXYS : 2, c’est le bon chiffre.');
  assert.match(dire(1, vraie, ''), /pas mesuré : pas de CF-Connecting-IP\. Adresses depuis la fin : privée, publique, publique\.$/);
  assert.match(dire(1, `${CF}, ${INTERNE}`), /pas mesuré : le visiteur n’est pas dans la liste/);
  assert.match(dire(1, vraie, AWA, '52.1.2.3'), /pas lu : l’intermédiaire direct/);
  for (const p of [dire(1, vraie), dire(1, vraie, 'xx<script>'), dire(1, `xx<script>, ${vraie}`, ''), dire(1, vraie, AWA, '52.1.2.3'), dire(3, vraie)]) assert.doesNotMatch(p, /\d+\.\d+|::|script/, p);
});

test('dans le vrai serveur : une phrase par situation, cinq au plus, même si on invente des listes', async () => {
  const phrases: string[] = [], app = await creerApp(base, { derriereProxy: 1, dire: (p) => { phrases.push(p); } });
  try {
    for (let i = 0; i < 20; i++) await app.inject(visite(`41.82.1.${i}`, '8.8.8.8'));
    assert.deepEqual(phrases, ['PROXYS : 1, ce n’est PAS le bon chiffre. Écrivez 3.']);
    for (let i = 0; i < 40; i++) await app.inject({ url, remoteAddress: DIRECT, headers: { 'x-forwarded-for': Array.from({ length: 4 }, (_, k) => (i >> k & 1 ? '10.1.1.1' : '8.8.8.8')).join() } });
    assert.equal(phrases.length, 5); assert.doesNotMatch(phrases.join(), /\d+\.\d+/);
  } finally { await app.close(); }
  const pc: string[] = [], local = await creerApp(base, { dire: (p) => { pc.push(p); } });
  try { await local.inject(visite(AWA)); assert.deepEqual(pc, [], 'rien sur le PC'); } finally { await local.close(); }
});

test('deux visiteurs comptés à part avec le bon chiffre ; ensemble quand il est trop petit ; et personne n’invente son adresse', async () => {
  const compter = async (derriereProxy: number, visites: ReturnType<typeof visite>[]) => {
    const app = await creerApp(base, { derriereProxy });
    try { const restes: number[] = []; for (const v of visites) restes.push(600 - Number((await app.inject(v)).headers['x-ratelimit-remaining'])); return restes; } finally { await app.close(); }
  };
  const deux = [visite(AWA), visite(AWA), visite(MODOU), visite(AWA), visite(MODOU)];
  assert.deepEqual(await compter(3, deux), [1, 2, 1, 3, 2], 'chacun son compteur');
  assert.deepEqual(await compter(1, deux), [1, 2, 3, 4, 5], 'trop petit : tout le monde ensemble');
  const menteur = ['8.8.8.8', '1.1.1.1, 9.9.9.9', MODOU, `${MODOU}, ${CF}, ${INTERNE}`].map((faux) => visite(AWA, faux));
  assert.deepEqual(await compter(3, menteur), [1, 2, 3, 4], 'une liste inventée ne change rien');
  assert.deepEqual(await compter(4, menteur.slice(0, 2)), [1, 1], 'trop grand : il pourrait mentir');
});

import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import type { FastifyInstance } from 'fastify';
import { creerApp } from '../serveur/app.ts';
import type { Base } from '../serveur/base.ts';

const MOT = 'poulet-bleu-du-lundi';
// Aucune de ces pages ne lit la base, sauf le compte des essais du mot de passe : une seule réponse suffit.
const base = { query: async () => ({ rows: [{ essais: 1 }], rowCount: 1 }) } as unknown as Base;
let dossier: string, vrai: FastifyInstance, essai: FastifyInstance;
before(async () => {
  dossier = await mkdtemp(join(tmpdir(), 'vl-essai-'));
  await writeFile(join(dossier, 'index.html'), '<!doctype html><html><head><title>Volaille Link</title></head><body><div id="racine"></div></body></html>');
  const site = pathToFileURL(dossier + sep);
  vrai = await creerApp(base, { site, derriereProxy: 1 });
  essai = await creerApp(base, { site, derriereProxy: 1, essai: { motDePasse: MOT, whatsapp: '+221770009999' } });
});
after(async () => { await vrai?.close(); await essai?.close(); await rm(dossier, { recursive: true, force: true }); });

// Comme en ligne : l'hébergeur ajoute l'adresse de celui qui lui parle à la fin de la liste.
const visiter = (app: FastifyInstance, url: string, liste: string, cookies = {}) => app.inject({ url, cookies, remoteAddress: '10.0.0.1', headers: { host: 'exemple.sn', 'x-forwarded-proto': 'https', 'x-forwarded-for': liste } });
const entrer = async (ip: string): Promise<Record<string, string>> => {
  const r = await essai.inject({ method: 'POST', url: '/essai', remoteAddress: '10.0.0.1', payload: `mot=${MOT}`, headers: { host: 'exemple.sn', origin: 'https://exemple.sn', 'x-forwarded-for': ip, 'content-type': 'application/x-www-form-urlencoded' } });
  assert.equal(r.statusCode, 303, r.body);
  return { vl_essai: r.cookies.find((c) => c.name === 'vl_essai')!.value };
};

test('sur le vrai site, les pages de l’essai n’existent pas : 404, même déguisées, même avec un ancien cookie', async () => {
  const cookies = await entrer('41.82.0.9');
  for (const url of ['/essai', '/essai/', '/essai?x=1', '/essai/adresse', '/essai/adresse/', '/essai/adresse?x=1', '/ESSAI/Adresse', '/%65ssai/adresse', '/essai%2Fadresse']) for (const c of [{}, cookies]) {
    const r = await visiter(vrai, url, '41.82.0.9', c);
    assert.equal(r.statusCode, 404, url);
    assert.doesNotMatch(r.body, /41\.82|10\.0\.0|PROXYS|racine/, url);
  }
  // Deux barres : refusé avant même de chercher la page (403). Rien ne se lit non plus.
  const deux = await visiter(vrai, '//essai/adresse', '41.82.0.9', cookies);
  assert.ok(deux.statusCode === 403 || deux.statusCode === 404, String(deux.statusCode));
  assert.doesNotMatch(deux.body, /41\.82|PROXYS|racine/);
  const envoi = await vrai.inject({ method: 'POST', url: '/essai', payload: `mot=${MOT}`, remoteAddress: '10.0.0.1', headers: { host: 'exemple.sn', origin: 'https://exemple.sn', 'content-type': 'application/x-www-form-urlencoded' } });
  assert.ok(envoi.statusCode >= 400 && !envoi.cookies.length, String(envoi.statusCode));
  // Le reste du site s'ouvre comme avant, aussi pour une adresse qui commence pareil.
  for (const url of ['/', '/poulets', '/espace', '/essais']) assert.equal((await visiter(vrai, url, '41.82.0.9')).statusCode, 200, url);
});

test('sur la version d’essai, /essai/adresse demande le mot de passe', async () => {
  for (const url of ['/essai/adresse', '/%65ssai/adresse', '/essai/adresse?mot=x']) for (const c of [{}, { vl_essai: 'faux' }, { vl_essai: MOT }]) {
    const r = await visiter(essai, url, '41.82.0.9', c);
    assert.equal(r.statusCode, 401, url);
    assert.doesNotMatch(r.body, /41\.82|10\.0\.0|PROXYS/, url);
  }
  assert.equal((await visiter(essai, '/essai/adresse', '41.82.0.9', await entrer('41.82.0.9'))).statusCode, 200);
});

test('chacun ne voit que sa propre visite, jamais l’adresse d’une autre personne', async () => {
  const awa = '41.82.0.9', modou = '2001:db8::77', a = await entrer(awa), m = await entrer(modou);
  const lire = async (ip: string, cookies: object) => { const r = await visiter(essai, '/essai/adresse', ip, cookies); assert.equal(r.headers['cache-control'], 'no-store', 'rien ne se garde en route'); return r.body; };
  // L'un après l'autre, puis tous en même temps.
  const pages = [await lire(awa, a), await lire(modou, m), ...await Promise.all([lire(awa, a), lire(modou, m), lire(awa, a), lire(modou, m)])];
  pages.forEach((page, i) => {
    const [moi, autre] = i % 2 ? [modou, awa] : [awa, modou];
    assert.ok(page.includes(`le site voit <b>${moi}</b>`) && page.includes(`<td>1</td><td>${moi}</td>`), page);
    assert.ok(!page.includes(autre), page);
    assert.equal(page.match(/<td>\d<\/td>/g)?.length, 1, 'une seule ligne : la sienne');
  });
});

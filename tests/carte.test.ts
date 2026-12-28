import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { creerApp } from '../serveur/app.ts';
import type { Base } from '../serveur/base.ts';
import { cadre, contours, SERVICE, style, type Region } from '../site/src/public/fond.ts';
import { economise } from '../site/src/public/mouvement.ts';

const PUBLIC = new URL('../site/src/public/', import.meta.url);
const REGIONS = JSON.parse(readFileSync(new URL('../site/public/images/regions-senegal.json', import.meta.url), 'utf8')) as Region[];
const dedans = ([x, y]: [number, number], r: Region): boolean => contours(r.d).reduce((oui, c) => c.reduce((o, [x1, y1], i) => {
  const [x2, y2] = c[(i + 1) % c.length]!;
  return (y1 > y) !== (y2 > y) && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1 ? !o : o;
}, oui), false);

test('les régions du dessin tombent au bon endroit sur la vraie carte', () => {
  assert.equal(REGIONS.length, 14);
  // De vraies villes, loin de la mer et des frontières.
  const villes: [string, [number, number]][] = [['Dakar', [-17.33, 14.75]], ['Thiès', [-16.926, 14.791]], ['Diourbel', [-16.231, 14.655]], ['Kaolack', [-16.073, 14.152]], ['Kaffrine', [-15.551, 14.106]], ['Tambacounda', [-13.667, 13.77]], ['Kédougou', [-12.18, 12.56]], ['Kolda', [-14.95, 12.894]], ['Louga', [-16.224, 15.619]], ['Ziguinchor', [-16.272, 12.583]]];
  for (const [nom, ville] of villes) assert.deepEqual(REGIONS.filter((r) => dedans(ville, r)).map((r) => r.n), [nom]);
  const [ouest, sud, est, nord] = cadre(REGIONS);
  assert.ok(Math.abs(ouest + 17.53) < 0.1 && Math.abs(sud - 12.31) < 0.1 && Math.abs(est + 11.36) < 0.1 && Math.abs(nord - 16.69) < 0.1, 'le cadre du Sénégal');
});

test('la carte n’appelle qu’un service extérieur, et le site n’en autorise pas d’autre', async () => {
  const adresses = (texte: string): string[] => [...new Set([...texte.matchAll(/https?:\/\/[^/"' ]+/g)].map((m) => m[0]))];
  assert.deepEqual(adresses(JSON.stringify(style(REGIONS))), [SERVICE]);
  const app = await creerApp({ query: () => { throw new Error('La base ne doit pas être lue'); } } as unknown as Base, { site: new URL('./faux-site/', import.meta.url), derriereProxy: 1 });
  try {
    const regles = Object.fromEntries(String((await app.inject('/')).headers['content-security-policy']).split(';').map((r) => { const [nom, ...valeurs] = r.trim().split(' '); return [nom, valeurs]; }));
    assert.deepEqual(regles['connect-src'], ["'self'", SERVICE]);
    assert.deepEqual(regles['script-src'], ["'self'"]);
    assert.equal(regles['worker-src'], undefined);
    assert.deepEqual(regles['media-src'], ["'self'", 'blob:', 'https://res.cloudinary.com'], 'un son choisi sur le téléphone se lit avant l’envoi');
    assert.deepEqual(regles['img-src'], ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com']);
  } finally { await app.close(); }
});

test('aucun éleveur sur la carte, et la bibliothèque reste à part', () => {
  const { sources, layers } = style(REGIONS);
  assert.deepEqual(Object.keys(sources), ['monde', 'cotes', 'regions', 'noms', 'quartiers']);
  for (const s of ['cotes', 'regions', 'noms', 'quartiers']) for (const f of (sources[s] as unknown as { data: { features: { properties: object }[] } }).data.features) assert.ok(Object.keys(f.properties).every((k) => k === 'nom' || k === 'rang'));
  assert.ok(layers.every((c) => !['circle', 'heatmap'].includes(c.type)), 'aucun point ni aucune zone de chaleur');
  for (const f of ['fond.ts', 'geo.ts', 'CarteLivraison.tsx']) assert.doesNotMatch(readFileSync(new URL(f, PUBLIC), 'utf8'), /useContenu|Donnees|modeles|\/api\/|offres/, f);
  // Importée ailleurs, la bibliothèque ralentirait l'ouverture de l'accueil.
  for (const f of readdirSync(PUBLIC, { recursive: true, encoding: 'utf8' }).filter((n) => /\.tsx?$/.test(n) && n !== 'geo.ts' && n !== 'fond.ts')) assert.doesNotMatch(readFileSync(new URL(f.replaceAll('\\', '/'), PUBLIC), 'utf8'), /^import (?!type).*(maplibre|geo\.ts|fond\.ts)/m, f);
});

test('la carte attend d’être demandée si le téléphone économise les données ou si le réseau est lent', () => {
  for (const reseau of [{ saveData: true, effectiveType: '4g' }, { effectiveType: '3g' }, { effectiveType: '2g' }, { effectiveType: 'slow-2g' }]) assert.equal(economise(reseau), true, JSON.stringify(reseau));
  for (const reseau of [undefined, {}, { saveData: false, effectiveType: '4g' }]) assert.equal(economise(reseau), false);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { creerApp } from '../serveur/app.ts';
import type { Base } from '../serveur/base.ts';
import { chercheurDePages } from '../serveur/page.ts';
import { manques } from '../partage/legal.ts';
import { entreprise, PAGES, PAGES_LEGALES, pageFiche } from '../partage/pages.ts';

const site = new URL('../site/', import.meta.url), HOTE = { host: 'volaille-link.example' };
const avec = (query: () => unknown): Base => ({ query }) as unknown as Base;
const muette = avec(() => { throw new Error('La base ne doit pas être lue'); });
const contenu = (html: string, balise: string) => new RegExp(`${balise}[^>]*(?:content|href)="([^"]*)"`).exec(html)?.[1];

test('chaque page publique a son titre et sa description, courts et différents', () => {
  const toutes = [...Object.values(PAGES), ...Object.values(PAGES_LEGALES), pageFiche('Poulet de chair')];
  assert.equal(new Set(toutes.map((p) => p.titre)).size, toutes.length); assert.equal(new Set(toutes.map((p) => p.description)).size, toutes.length);
  for (const p of toutes) assert.ok(p.titre.length <= 45 && p.description.length >= 60 && p.description.length <= 170, `${p.titre} : ${p.description.length}`);
  for (const mot of ['poulets', 'Dakar', 'mariage', 'baptême']) for (const c of ['/', '/poulets'] as const) assert.ok(`${PAGES[c].titre} ${PAGES[c].description}`.includes(mot), `${c} ${mot}`);
  for (const p of toutes) assert.doesNotMatch(`${p.titre} ${p.description}`, /CFA|\d|meilleur|garanti|Ndiaye/i);
});

test('robots.txt et sitemap.xml : les pages publiques seulement, jamais l’espace', async () => {
  const app = await creerApp(muette, { site, derriereProxy: 1 });
  try {
    const robots = await app.inject({ url: '/robots.txt', headers: HOTE }), plan = await app.inject({ url: '/sitemap.xml', headers: HOTE });
    assert.deepEqual([robots.statusCode, robots.headers['content-type']], [200, 'text/plain; charset=utf-8']);
    assert.equal(robots.body, 'User-agent: *\nAllow: /\n\nSitemap: https://volaille-link.example/sitemap.xml\n');
    assert.deepEqual([plan.statusCode, plan.headers['content-type']], [200, 'application/xml; charset=utf-8']);
    const attendues = [...Object.keys(PAGES), ...(manques().length ? [] : Object.keys(PAGES_LEGALES))];
    assert.deepEqual([...plan.body.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]), attendues.map((c) => `https://volaille-link.example${c}`));
    assert.doesNotMatch(robots.body + plan.body, /espace|api|offre/);
    // Un nom d'hôte piégé n'est écrit nulle part.
    const piege = { host: 'x"><script>' };
    assert.doesNotMatch((await app.inject({ url: '/robots.txt', headers: piege })).body, /script|Sitemap/);
    assert.equal((await app.inject({ url: '/sitemap.xml', headers: piege })).statusCode, 404);
    assert.equal((await app.inject({ method: 'POST', url: '/robots.txt', headers: { ...HOTE, origin: 'https://volaille-link.example' } })).statusCode, 404);
  } finally { await app.close(); }
});

test('l’adresse du site se règle à un seul endroit : ADRESSE_SITE la change partout', async () => {
  const app = await creerApp(muette, { site, derriereProxy: 1, adresseSite: 'https://exemple.sn' });
  try {
    for (const url of ['/', '/POULETS/?fbclid=x', '/robots.txt', '/sitemap.xml']) {
      const { body } = await app.inject({ url, headers: HOTE });
      assert.ok(body.includes('https://exemple.sn/') && !body.includes('volaille-link.example'), url);
    }
    const { body } = await app.inject({ url: '/POULETS/?fbclid=x', headers: HOTE });
    assert.deepEqual(['rel="canonical"', 'og:url', 'og:image"'].map((b) => contenu(body, b)), ['https://exemple.sn/poulets', 'https://exemple.sn/poulets', 'https://exemple.sn/images/partage.jpg']);
  } finally { await app.close(); }
});

test('le titre et la description partent dans la page, et ce qui n’est pas public reste hors de Google', async () => {
  const app = await creerApp(avec(async () => ({ rows: [] })), { site, derriereProxy: 1 });
  try {
    for (const [url, p] of Object.entries(PAGES)) {
      const r = await app.inject({ url, headers: HOTE });
      assert.ok(r.body.includes(`<title>${p.titre} | Volaille Link</title>`), url);
      assert.deepEqual(['name="description"', 'og:title', 'og:description'].map((b) => contenu(r.body, b)), [p.description, p.titre, p.description], url);
      assert.equal(r.headers['x-robots-tag'], undefined, url);
    }
    for (const url of ['/espace', '/espace/stocks', '/offre/12', '/offre/0', '/offre/99999999999', '/nimporte', '/constructor', '/__proto__', ...(manques().length ? ['/conditions', '/mentions-legales'] : [])]) {
      const r = await app.inject({ url, headers: HOTE });
      assert.deepEqual([r.statusCode, r.headers['x-robots-tag'], contenu(r.body, 'rel="canonical"')], [200, 'noindex', undefined], url);
    }
  } finally { await app.close(); }
});

test('la fiche : le nom du poulet, écrit sans danger, et la page part même si la base dort', async () => {
  const nom = 'Coq "géant" <b>$& d’ici';
  const app = await creerApp(avec(async () => ({ rows: [{ id: 7, nom }] })), { site, derriereProxy: 1 });
  try {
    const { body, headers } = await app.inject({ url: '/offre/7', headers: HOTE });
    assert.ok(body.includes('<title>Coq &#34;géant&#34; &#60;b&#62;$&#38; d’ici, livraison à Dakar | Volaille Link</title>'), body);
    assert.equal(contenu(body, 'rel="canonical"'), 'https://volaille-link.example/offre/7'); assert.equal(headers['x-robots-tag'], undefined);
  } finally { await app.close(); }
  const debut = Date.now();
  assert.deepEqual(await chercheurDePages(avec(() => new Promise(() => {})), { patience: 50 })('/offre/7'), { chemin: '/offre/7', mots: pageFiche(null) }); assert.ok(Date.now() - debut < 1000);
  assert.deepEqual(await chercheurDePages(muette)('/offre/7'), { chemin: '/offre/7', mots: pageFiche(null) });
});

test('mille fiches ouvertes d’un coup : la base est lue une seule fois, puis de nouveau quand c’est trop vieux', async () => {
  let lectures = 0;
  const chercher = chercheurDePages(avec(async () => { lectures++; return { rows: [{ id: 7, nom: 'Poulet de chair' }] }; }), { memoire: 60 });
  const pages = await Promise.all(Array.from({ length: 1000 }, (_, i) => chercher(`/offre/${i + 1}`)));
  assert.deepEqual([lectures, pages.filter(Boolean).length], [1, 1]);
  await new Promise((r) => setTimeout(r, 90)); await chercher('/offre/7'); assert.equal(lectures, 2);
});

test('les informations d’entreprise : celles des réglages, rien d’inventé', () => {
  const lire = (heureDebut: number, heureFin: number) => entreprise({ whatsapp: '+221770001122', heureDebut, heureFin }, 'https://exemple.sn')['@graph'][1] as Record<string, any>;
  const e = lire(8, 24);
  assert.deepEqual([e.name, e.telephone, e.contactPoint.url, e.url, e.areaServed.map((z: { name: string }) => z.name)], ['Volaille Link', '+221770001122', 'https://wa.me/221770001122', 'https://exemple.sn/', ['Région de Dakar', 'Sénégal']]);
  assert.deepEqual([e, lire(0, 24), lire(9, 18)].map((x) => [x.openingHoursSpecification.opens, x.openingHoursSpecification.closes]), [['08:00', '23:59'], ['00:00', '23:59'], ['09:00', '18:00']]);
  assert.doesNotMatch(JSON.stringify(e), /"(address|geo|aggregateRating|review|priceRange|founder|foundingDate)"|Ndiaye|leveur":/);
});

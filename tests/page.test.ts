import assert from 'node:assert/strict';
import { test } from 'node:test';
import { creerApp } from '../serveur/app.ts';
import type { Base } from '../serveur/base.ts';

// Aucune de ces adresses ne doit toucher à la base.
const base = { query: () => { throw new Error('La base ne doit pas être lue'); } } as unknown as Base;
const site = new URL('./faux-site/', import.meta.url);

test('l’accueil et chaque page du site s’ouvrent, avec l’image de partage, et l’espace reste hors de Google', async () => {
  const app = await creerApp(base, { site, derriereProxy: 1 });
  try {
    for (const url of ['/', '/?fbclid=x', '/poulets', '/offre/1', '/babacar', '/confidentialite', '/conditions', '/mentions-legales', '/espace']) {
      const r = await app.inject({ method: 'GET', url, headers: { host: 'volaille-link.example' } });
      assert.equal(r.statusCode, 200, `${url} ${r.body}`);
      assert.match(r.headers['content-type'] as string, /^text\/html/);
      assert.ok(r.body.includes('<meta property="og:image" content="https://volaille-link.example/images/partage.jpg" />'), url);
    }
    // L'espace de Babacar reste hors de Google, les pages des clients non.
    for (const [url, consigne] of [['/', undefined], ['/poulets', undefined], ['/babacar', undefined], ['/espace', 'noindex'], ['/espace/', 'noindex'], ['/espace?x=1', 'noindex'], ['/espace/stocks', 'noindex'], ['/ESPACE/plus', 'noindex']] as const) {
      const r = await app.inject(url);
      assert.deepEqual([r.statusCode, r.headers['x-robots-tag']], [200, consigne], url);
      // Les poulets sont demandés d'avance pour un client, jamais pour l'espace.
      assert.equal(/public\/offres>; rel=preload/.test(String(r.headers.link)), !consigne, url);
    }
    assert.equal((await app.inject({ method: 'HEAD', url: '/', headers: { host: 'volaille-link.example' } })).statusCode, 200);
    assert.equal((await app.inject('/images/essai.txt')).statusCode, 200);
    assert.equal((await app.inject('/images/absente.jpg')).statusCode, 404);
    // Le code part compressé si le téléphone sait le lire, avec le bon type et la même mémoire d'un an.
    for (const [accepte, attendu] of [['gzip, deflate, br', 'br'], ['gzip', 'gzip'], ['identity', undefined]] as const) {
      const r = await app.inject({ url: '/assets/essai.js', headers: { 'accept-encoding': accepte } });
      assert.deepEqual([r.statusCode, r.headers['content-encoding'], /javascript/.test(String(r.headers['content-type'])), /immutable/.test(String(r.headers['cache-control'])), /accept-encoding/i.test(String(r.headers.vary))], [200, attendu, true, true, true], accepte);
    }
    // Un nom d'hôte piégé n'est jamais écrit dans la page.
    assert.ok(!(await app.inject({ method: 'GET', url: '/', headers: { host: 'x"><script>' } })).body.includes('<script>'));
  } finally { await app.close(); }
});

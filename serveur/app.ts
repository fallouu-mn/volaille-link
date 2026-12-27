import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import limite from '@fastify/rate-limit';
import fichiers from '@fastify/static';
import fastify, { type FastifyInstance } from 'fastify';
import type { Base } from './base.ts';
import { routesPubliques } from './public.ts';

const SITE = fileURLToPath(new URL('../site/dist/', import.meta.url));

export async function creerApp(base: Base, options: { journal?: boolean; derriereProxy?: boolean } = {}): Promise<FastifyInstance> {
  const app = fastify({ logger: options.journal ? { level: 'warn' } : false, trustProxy: options.derriereProxy ?? false, bodyLimit: 64 * 1024 });

  await app.register(helmet, { contentSecurityPolicy: { directives: {
    defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], fontSrc: ["'self'", 'data:'],
    imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'], mediaSrc: ["'self'", 'https://res.cloudinary.com'],
    connectSrc: ["'self'"], objectSrc: ["'none'"], frameAncestors: ["'none'"], upgradeInsecureRequests: options.derriereProxy ? [] : null,
  } } });
  await app.register(cookie);
  await app.register(limite, { max: 300, timeWindow: '1 minute' });

  app.setErrorHandler((e: Error & { statusCode?: number }, _req, rep) => {
    const code = e.statusCode ?? 500;
    if (code >= 500) app.log.error({ err: e.message }, 'erreur');
    const message = code === 429 ? 'Trop de demandes. Réessayez dans un moment.' : code >= 500 ? 'Un problème est survenu. Réessayez dans un moment.'
      : 'La demande est incomplète ou incorrecte.';
    return rep.code(code).send({ message });
  });

  // Fermé par défaut : seule la partie publique répond sans connexion.
  app.addHook('onRequest', async (req, rep) => {
    const chemin = req.url.split('?')[0] ?? '';
    if (chemin.startsWith('/api/') && !chemin.startsWith('/api/public/')) return rep.code(401).send({ message: 'Connectez-vous pour continuer.' });
  });
  await app.register(routesPubliques, { prefix: '/api/public', base });

  const site = existsSync(SITE);
  if (site) await app.register(fichiers, { root: SITE, setHeaders: (r, f) => { void r.header('Cache-Control', /[\\/]assets[\\/]/.test(f) ? 'public, max-age=31536000, immutable' : 'no-cache'); } });
  app.setNotFoundHandler((req, rep) => {
    const page = req.method === 'GET' && !req.url.startsWith('/api/') && !/\.[a-z0-9]{2,5}($|\?)/i.test(req.url);
    return site && page ? rep.sendFile('index.html') : rep.code(404).send({ message: 'Introuvable.' });
  });
  return app;
}

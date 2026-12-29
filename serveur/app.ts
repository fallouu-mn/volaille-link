import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import cookie from '@fastify/cookie';
import helmet from '@fastify/helmet';
import limite from '@fastify/rate-limit';
import fichiers from '@fastify/static';
import fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import { routesActions } from './actions.ts';
import { cleAdresse, confiance, direProxys } from './adresse.ts';
import type { Base } from './base.ts';
import { routesConnexion, sessionOuverte } from './connexion.ts';
import { routesCommandes } from './espace-commandes.ts';
import { routesEleveurs } from './espace-eleveurs.ts';
import { routesBabacar } from './espace-babacar.ts';
import { routesFete } from './espace-fete.ts';
import { routesOffres } from './espace-offres.ts';
import { routesAttentes } from './espace-attentes.ts';
import { routesAvis } from './espace-avis.ts';
import { routesSuppression } from './suppression.ts';
import { routesTypes } from './espace-types.ts';
import { routesReglages } from './espace-reglages.ts';
import { routesSuivi } from './espace-suivi.ts';
import { BANDEAU, fermerEssai, type Essai } from './essai.ts';
import { creerNotifications, routesNotifications, type Notifications } from './notifications.ts';
import { lirePage } from './page.ts';
import { routesPhotos, type Cloudinary } from './photos.ts';
import { prevoirMenage } from './fichiers.ts';
import { routesPubliques } from './public.ts';
import { Refus } from './refus.ts';
import { routesVocal } from './vocal.ts';

const SITE = new URL('../site/dist/', import.meta.url);

export async function creerApp(base: Base, options: { journal?: boolean; derriereProxy?: number; cloudinary?: Cloudinary | null; site?: URL; adresseSite?: string | null; notifications?: Notifications; essai?: Essai | null; /** Reçoit la mesure de PROXYS, sans aucune adresse. */ dire?: (phrase: string) => void } = {}): Promise<FastifyInstance> {
  // Nombre d'intermédiaires devant nous. 0 : on est sur le PC, pas en ligne.
  const proxys = options.derriereProxy ?? 0;
  const enLigne = proxys > 0;
  const notifications = options.notifications ?? creerNotifications(base, null), essai = options.essai ?? null;
  const app = fastify({ logger: options.journal ? { level: 'warn' } : false, trustProxy: enLigne ? confiance(proxys) : false, bodyLimit: 64 * 1024,
    // Rien n'est deviné : sans ça, `null` deviendrait 0, donc un stock vide, et un champ inconnu passerait sans bruit.
    ajv: { customOptions: { coerceTypes: false, removeAdditional: false, allowUnionTypes: true } } });

  await app.register(helmet, { contentSecurityPolicy: { directives: {
    defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], fontSrc: ["'self'", 'data:'],
    imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'], mediaSrc: ["'self'", 'blob:', 'https://res.cloudinary.com'],
    // Seul service extérieur : les morceaux de la carte de livraison (`site/src/public/fond.ts`).
    connectSrc: ["'self'", 'https://tiles.openfreemap.org'], objectSrc: ["'none'"], frameAncestors: ["'none'"], upgradeInsecureRequests: enLigne ? [] : null,
  } } });
  await app.register(cookie);
  // Beaucoup de téléphones partagent la même adresse : les fichiers du site (images, polices, pages) ne comptent pas, seulement les demandes à l'API.
  const versApi = (req: FastifyRequest): boolean => req.url.startsWith('/api/') || Boolean(req.routeOptions.url?.startsWith('/api/'));
  await app.register(limite, { max: 600, timeWindow: '1 minute', keyGenerator: (req) => cleAdresse(req.ip), allowList: (req) => !versApi(req) });

  app.setErrorHandler((e: Error & { statusCode?: number }, _req, rep) => {
    if (e instanceof Refus) return rep.code(e.statusCode).send({ message: e.message, ...(e.reste !== undefined && { reste: e.reste }) });
    const code = e.statusCode ?? 500;
    if (code >= 500) app.log.error({ err: e.message }, 'erreur');
    const message = code === 429 ? 'Trop de demandes. Réessayez dans un moment.' : code >= 500 ? 'Un problème est survenu. Réessayez dans un moment.'
      : code === 413 ? 'Ce fichier est trop lourd : 8 Mo au maximum.' : 'La demande est incomplète ou incorrecte.';
    return rep.code(code).send({ message });
  });

  // Une écriture doit venir de notre propre page. Le site de développement est accepté sur le PC seulement.
  const origineConnue = (req: FastifyRequest): boolean => {
    const { origin, host } = req.headers;
    return origin !== undefined && (origin === `${enLigne ? 'https' : 'http'}://${host}` || (!enLigne && origin === 'http://localhost:5173'));
  };

  // PROXYS mesuré sur les vraies visites. Chaque phrase une seule fois, cinq au plus par démarrage : le journal ne raconte pas les visites.
  const dites = new Set<string>(), { dire } = options;
  if (enLigne && dire) app.addHook('onRequest', async (req) => {
    const liste = req.headers['x-forwarded-for']?.toString();
    if (!liste || dites.size >= 5) return;
    const phrase = direProxys(proxys, req.socket.remoteAddress ?? '', liste, req.headers['cf-connecting-ip']?.toString());
    if (!dites.has(phrase)) { dites.add(phrase); dire(phrase); }
  });

  // La version d'essai en ligne : tout est derrière un mot de passe, avant même de regarder la page demandée.
  if (essai) await fermerEssai(app, base, essai, proxys);

  // Fermé par défaut. On regarde la route reconnue par Fastify, pas le texte de l'adresse : il peut être déguisé (/%61pi/…).
  app.addHook('onRequest', async (req, rep) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !origineConnue(req)) return rep.code(403).send({ message: 'Cette demande ne vient pas du site.' });
    const route = req.routeOptions.url;
    // Aucune route, l'accueil, ou « /* » qui sert les fichiers du site : pas de donnée privée derrière.
    const page = (route === undefined || route === '/' || route === '/*') && !req.url.startsWith('/api/');
    // Ces adresses n'existent que sur la version d'essai, et `fermerEssai` les a déjà contrôlées.
    if (essai && (route === '/essai' || route === '/essai/adresse')) return;
    if (page || route === '/api/connexion' || route?.startsWith('/api/public/')) return;
    if (!(await sessionOuverte(base, req.cookies, rep, enLigne))) return rep.code(401).send({ message: 'Connectez-vous pour continuer.' });
  });
  await app.register(routesConnexion, { prefix: '/api', base, enLigne });
  const cloudinary = options.cloudinary ?? null;
  // Une photo changée, retirée ou annulée laisse un fichier derrière elle : il part de Cloudinary un peu après.
  const menage = prevoirMenage(base, cloudinary);
  app.addHook('onReady', async () => { menage.bientot(); });
  app.addHook('onClose', async () => { menage.arreter(); notifications.arreter(); await notifications.finir(); });
  // Change à chaque geste de Babacar. Une page client ouverte la compare, et se met à jour seule. En mémoire : la base peut dormir.
  let version = randomUUID();
  await app.register(async (espace) => {
    espace.addHook('onResponse', async (req, rep) => { if (req.method !== 'GET' && rep.statusCode < 300) version = randomUUID(); });
    espace.addHook('onResponse', async (req) => { if (req.method !== 'GET' && /\/(offres|types|eleveurs|photos|vocal|babacar|actions)\b/.test(req.routeOptions.url ?? '')) menage.bientot(); });
    // L'heure du rappel a peut-être changé, ou son changement est annulé.
    espace.addHook('onResponse', async (req) => { if (req.method !== 'GET' && /\/(reglages|actions)\b/.test(req.routeOptions.url ?? '')) await notifications.programmer(); });
    await espace.register(routesEleveurs, { base });
    await espace.register(routesTypes, { base, cloudinary });
    await espace.register(routesOffres, { base, cloudinary });
    await espace.register(routesCommandes, { base });
    await espace.register(routesSuivi, { base });
    await espace.register(routesPhotos, { base, cloudinary });
    await espace.register(routesVocal, { base, cloudinary });
    await espace.register(routesBabacar, { base, cloudinary });
    await espace.register(routesFete, { base });
    await espace.register(routesReglages, { base, adresseSite: essai ? null : options.adresseSite ?? null, notifications });
    await espace.register(routesNotifications, { base, notifications });
    await espace.register(routesAttentes, { base });
    await espace.register(routesAvis, { base });
    await espace.register(routesSuppression, { base });
    await espace.register(routesActions, { base });
  }, { prefix: '/api/espace' });
  app.get('/api/public/version', { config: { rateLimit: false } }, async (_req, rep) => { void rep.header('Cache-Control', 'no-store'); return { version }; });
  await app.register(routesPubliques, { prefix: '/api/public', base, notifications });

  const dossier = fileURLToPath(options.site ?? SITE), site = existsSync(dossier);
  // « index: false » : la page passe toujours par `lirePage`, pour l'image de partage.
  if (site) await app.register(fichiers, { root: dossier, index: false, preCompressed: true, setHeaders: (r, f) => { void r.header('Cache-Control', /[\\/]assets[\\/]/.test(f) ? 'public, max-age=31536000, immutable' : 'no-cache'); } });
  const pageDuSite = site ? lirePage(`${dossier}index.html`, enLigne, essai ? BANDEAU : '') : null;
  // Le téléphone du client demande les poulets en même temps que le code, sans attendre de l'avoir lu. Pas pour l'espace de Babacar : il ne s'en sert pas.
  const AVANCE = ['accueil', 'offres'].map((x) => `</api/public/${x}>; rel=preload; as=fetch; crossorigin=anonymous`).join(', ');
  // Sur le vrai site, la version d'essai n'existe pas : une vraie réponse 404, même si l'adresse est déguisée (/%65ssai).
  const versEssai = (url: string): boolean => { try { return /^\/+essai(\/|$)/i.test(decodeURIComponent(url.split('?')[0]!)); } catch { return false; } };
  const dansEspace = (url: string): boolean => /^\/espace(?![^/?])/i.test(url);
  const envoyerPage = (page: (hote: string | undefined) => string, req: FastifyRequest, rep: FastifyReply) => (dansEspace(req.url) ? rep : rep.header('Link', AVANCE)).header('Cache-Control', 'no-cache').type('text/html; charset=utf-8').send(page(req.headers.host));
  // Sans cette ligne, « / » est pris pour un dossier et refusé.
  if (pageDuSite) app.get('/', (req, rep) => envoyerPage(pageDuSite, req, rep));
  app.setNotFoundHandler((req, rep) => {
    const page = (req.method === 'GET' || req.method === 'HEAD') && !req.url.startsWith('/api/') && !/\.[a-z0-9]{2,5}($|\?)/i.test(req.url) && (essai !== null || !versEssai(req.url));
    // Google ne doit pas montrer l'espace de Babacar. Sa page reste lisible : bloquée par robots.txt, Google ne verrait pas cette consigne.
    if (dansEspace(req.url) && !essai) void rep.header('X-Robots-Tag', 'noindex');
    return pageDuSite && page ? envoyerPage(pageDuSite, req, rep) : rep.code(404).send({ message: 'Introuvable.' });
  });
  return app;
}

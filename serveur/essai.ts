import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { normaliserNumero } from '../partage/metier.ts';
import { cleAdresse } from './adresse.ts';
import { transaction, type Base } from './base.ts';
import { essaiPermis } from './connexion.ts';
import { remplirExemples } from './exemples.ts';

/** La version d'essai en ligne : sa propre base, des données inventées, un mot de passe à l'entrée, et rien dans Google. */
export interface Essai { motDePasse: string; whatsapp: string }

export function lireEssai(e: Record<string, string | undefined>): Essai | null {
  const voulu = e.ESSAI?.trim().toLowerCase();
  if (!voulu) return null;
  if (voulu !== 'oui') throw new Error('ESSAI doit valoir « oui », ou rester vide.');
  const motDePasse = e.ESSAI_MOT_DE_PASSE?.trim() ?? '', whatsapp = normaliserNumero(e.ESSAI_WHATSAPP ?? '');
  if (motDePasse.length < 12) throw new Error('Version d’essai : ESSAI_MOT_DE_PASSE manque, ou fait moins de 12 caractères.');
  if (!whatsapp) throw new Error('Version d’essai : ESSAI_WHATSAPP manque, ou n’est pas un mobile sénégalais. Mettez votre numéro, pas celui de Babacar.');
  return { motDePasse, whatsapp };
}

/**
 * Remplit la base d'essai la première fois. Une base qui a déjà quelque chose, sans être marquée « essai », est refusée : ce serait la vraie.
 * Et dans l'autre sens, le vrai site refuse de démarrer sur une base d'essai.
 */
export async function preparerBase(base: Base, essai: Essai | null): Promise<'remplie' | 'prete' | 'vraie'> {
  return transaction(base, async (c) => {
    const marquee = (await c.query<{ essai: boolean }>('SELECT essai FROM reglage FOR UPDATE')).rows[0]!.essai;
    if (!essai) {
      if (marquee) throw new Error('Cette base est celle de la version d’essai, avec des données inventées. Le vrai site doit avoir sa propre base.');
      return 'vraie';
    }
    if (marquee) return 'prete';
    if ((await c.query('SELECT 1 FROM eleveur UNION ALL SELECT 1 FROM offre UNION ALL SELECT 1 FROM client UNION ALL SELECT 1 FROM commande LIMIT 1')).rowCount) throw new Error('Cette base contient déjà des données. La version d’essai doit avoir sa propre base, vide.');
    await remplirExemples(c);
    // Sur cette base seulement, les données inventées se montrent sur le site.
    for (const table of ['eleveur', 'offre', 'client', 'commande']) await c.query(`UPDATE ${table} SET exemple = false`);
    await c.query('UPDATE reglage SET essai = true, whatsapp = $1', [essai.whatsapp]);
    return 'remplie';
  });
}

const COOKIE = 'vl_essai', JOURS = 30;
// Ce qu'un téléphone va chercher tout seul, sans le mot de passe, pour mettre l'espace sur l'écran d'accueil. Rien de privé.
const LIBRES = /^\/(espace\.webmanifest|espace-sw\.js|logo\.svg|icones\/[\w-]+\.png)$/;
const texte = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Seulement une page d'ici : « //ailleurs.com » enverrait chez quelqu'un d'autre. */
const suite = (v: unknown): string => (typeof v === 'string' && /^\/(?![/\\])[\w\-./?=&%]*$/.test(v) && v.length < 300 ? v : '/');

/** Le petit signe rouge en haut de chaque page : personne ne doit croire que ces poulets existent. */
export const BANDEAU = '<div style="position:fixed;top:0;left:50%;transform:translateX(-50%);z-index:200;pointer-events:none;background:#b3201a;color:#fff;font:600 12px/1 system-ui,sans-serif;padding:4px 10px 5px;border-radius:0 0 10px 10px;white-space:nowrap">Essai : poulets inventés</div>';

const pageEntree = (vers: string, erreur = ''): string => `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>Version d’essai</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#ffc13b;color:#07281c;font:500 17px/1.5 system-ui,sans-serif}form{background:#fff;border-radius:28px;padding:30px;width:min(86vw,380px);box-sizing:border-box}h1{margin:0 0 8px;font-size:28px;line-height:1.15}p{margin:0 0 18px}label{font-weight:700;display:block}input{box-sizing:border-box;width:100%;height:54px;margin:6px 0 14px;border:2px solid #d3e2d7;border-radius:14px;padding:0 14px;font:inherit}button{width:100%;min-height:56px;border:0;border-radius:99px;background:#0b4a32;color:#fff;font:inherit;font-weight:700}.e{color:#b3201a;font-weight:700}</style></head>
<body><form method="post" action="/essai"><h1>Version d’essai</h1><p>Les poulets, les éleveurs et les clients sont inventés. Rien n’est à vendre ici.</p>
<input type="hidden" name="vers" value="${texte(vers)}"><label>Mot de passe de l’essai<input type="password" name="mot" autocomplete="current-password" maxlength="200" required autofocus></label>${erreur && `<p class="e" role="alert">${erreur}</p>`}<button>Entrer</button></form></body></html>`;

/**
 * Quelle adresse chaque `PROXYS` donnerait. Chaque intermédiaire ajoute une adresse à la fin de la liste : on compte depuis la fin.
 * Le bon chiffre est le plus petit en face de l'adresse du visiteur. Plus loin, le début de la liste peut être inventé.
 */
export const adressesParProxys = (liste: string | undefined): string[] => (liste ?? '').split(',').map((a) => a.trim()).filter(Boolean).reverse().slice(0, 9);

const pageAdresse = (vue: string, reglage: number, adresses: string[]): string => `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>Régler PROXYS</title>
<style>body{margin:0 auto;padding:40px 20px;max-width:520px;color:#07281c;font:500 17px/1.5 system-ui,sans-serif}h1{font-size:28px;line-height:1.15}table{border-collapse:collapse;width:100%}td,th{text-align:left;padding:10px;border-bottom:1px solid #d3e2d7;overflow-wrap:anywhere}</style></head>
<body><h1>Régler PROXYS</h1><p>Réglage actuel : <b>PROXYS = ${reglage}</b>. Avec lui, le site voit <b>${texte(vue)}</b>.</p>
${adresses.length ? `<table><tr><th>PROXYS</th><th>Adresse que le site verrait</th></tr>${adresses.map((a, i) => `<tr><td>${i + 1}</td><td>${texte(a)}</td></tr>`).join('')}</table><p>Cherchez votre adresse internet dans ce tableau. Le bon réglage est le plus petit chiffre en face d’elle.</p>` : '<p>Aucun intermédiaire : c’est normal sur un PC, pas en ligne.</p>'}</body></html>`;

/** Ferme tout le site derrière un mot de passe. À appeler avant les autres routes. */
export async function fermerEssai(app: FastifyInstance, base: Base, essai: Essai, proxys: number): Promise<void> {
  const enLigne = proxys > 0;
  const signe = (t: string): Buffer => createHmac('sha256', essai.motDePasse).update(t).digest();
  const jeton = signe('vl-essai').toString('base64url');
  const pareil = (a: string, b: string): boolean => timingSafeEqual(signe(a), signe(b));
  const montrer = (rep: FastifyReply, code: number, vers: string, erreur?: string) => rep.code(code).type('text/html; charset=utf-8').header('Cache-Control', 'no-store')
    // Sans cette ligne, le navigateur cache d'où vient le formulaire, et le serveur le refuserait.
    .header('Referrer-Policy', 'same-origin').send(pageEntree(vers, erreur));

  app.addHook('onRequest', async (req: FastifyRequest, rep) => {
    void rep.header('X-Robots-Tag', 'noindex, nofollow, noarchive');
    const chemin = req.url.split('?')[0]!, lit = req.method === 'GET' || req.method === 'HEAD';
    if ((lit && LIBRES.test(chemin)) || req.routeOptions.url === '/essai' || pareil(req.cookies[COOKIE] ?? '', jeton)) return;
    if (!lit || req.url.startsWith('/api/') || req.routeOptions.url?.startsWith('/api/')) return rep.code(401).send({ message: 'Entrez d’abord le mot de passe de la version d’essai.' });
    return montrer(rep, 401, suite(req.url));
  });

  await app.register(async (porte) => {
    porte.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string', bodyLimit: 2048 }, (_req, corps, fait) => { fait(null, Object.fromEntries(new URLSearchParams(String(corps)))); });
    porte.get('/essai', (_req, rep) => montrer(rep, 200, '/'));
    porte.post<{ Body: Record<string, unknown> | null }>('/essai', async (req, rep) => {
      const vers = suite(req.body?.vers), mot = req.body?.mot, cle = `essai:${cleAdresse(req.ip)}`;
      if (!(await essaiPermis(base, cle))) return montrer(rep, 429, vers, 'Trop d’essais. Réessayez dans 15 minutes.');
      if (typeof mot !== 'string' || !pareil(mot.trim(), essai.motDePasse)) return montrer(rep, 401, vers, 'Ce n’est pas le bon mot de passe.');
      await base.query('DELETE FROM essai_connexion WHERE adresse = $1', [cle]);
      return rep.setCookie(COOKIE, jeton, { path: '/', httpOnly: true, secure: enLigne, sameSite: 'lax', maxAge: JOURS * 86_400 }).redirect(vers, 303);
    });
    porte.get('/essai/adresse', (req, rep) => rep.type('text/html; charset=utf-8').header('Cache-Control', 'no-store').send(pageAdresse(req.ip, proxys, adressesParProxys(req.headers['x-forwarded-for']?.toString()))));
  });
}

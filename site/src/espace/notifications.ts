import type { AbonnementTelephone } from '../../../partage/modeles.ts';
import { appeler } from './api.ts';

/**
 * Où en est cet appareil. `iphone` : il faut d'abord mettre l'espace sur l'écran d'accueil. `refuse` : bloquées dans les réglages du téléphone.
 * `impossible` : ce navigateur ne sait pas les recevoir.
 */
export type EtatAppareil = 'actif' | 'eteint' | 'refuse' | 'iphone' | 'impossible';

const FICHIER = '/espace-sw.js', ZONE = '/espace';
const installe = (): boolean => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
// Un iPad récent se présente comme un Mac : on reconnaît son écran tactile.
const iphone = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const possible = (): boolean => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

const enregistre = async (): Promise<ServiceWorkerRegistration | undefined> => (await navigator.serviceWorker.getRegistrations()).find((r) => new URL(r.scope).pathname === ZONE);
const actuel = async (): Promise<PushSubscription | null> => (await (await enregistre())?.pushManager.getSubscription()) ?? null;

export async function etatAppareil(): Promise<EtatAppareil> {
  if (iphone() && !installe()) return 'iphone';
  if (!possible()) return 'impossible';
  if (Notification.permission === 'denied') return 'refuse';
  return Notification.permission === 'granted' && (await actuel()) ? 'actif' : 'eteint';
}

const octets = (b64: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(b64.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));
const enTexte = (b: ArrayBuffer | null): string => btoa(String.fromCharCode(...new Uint8Array(b ?? new ArrayBuffer(0)))).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const pourServeur = (s: PushSubscription): AbonnementTelephone => ({ adresse: s.endpoint, cle: enTexte(s.getKey('p256dh')), secret: enTexte(s.getKey('auth')) });

async function abonner(cle: string): Promise<void> {
  const r = (await enregistre()) ?? await navigator.serviceWorker.register(FICHIER, { scope: ZONE });
  await pret(r);
  let s = await r.pushManager.getSubscription();
  // Les clés du serveur ont changé : l'ancien abonnement ne recevrait plus rien.
  if (s && enTexte(s.options.applicationServerKey) !== cle) { await s.unsubscribe(); s = null; }
  s ??= await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: octets(cle) });
  await appeler('/espace/notifications', 'POST', pourServeur(s));
}
/** Un abonnement demande un fichier déjà en marche. */
const pret = (r: ServiceWorkerRegistration): Promise<void> => new Promise((ok) => {
  const w = r.active ?? r.waiting ?? r.installing;
  if (!w || w.state === 'activated') { ok(); return; }
  w.addEventListener('statechange', () => { if (w.state === 'activated' || w.state === 'redundant') ok(); });
});

/** À appeler pendant l'appui sur le bouton : le téléphone n'accepte la question qu'à ce moment-là. */
export async function activer(cle: string): Promise<EtatAppareil> {
  if ((await Notification.requestPermission()) !== 'granted') return etatAppareil();
  await abonner(cle);
  return 'actif';
}
export async function couper(): Promise<void> {
  const s = await actuel();
  if (!s) return;
  await appeler('/espace/notifications', 'DELETE', { adresse: s.endpoint });
  await s.unsubscribe();
}
export async function essayer(): Promise<void> {
  const s = await actuel();
  if (s) await appeler('/espace/notifications/essai', 'POST', { adresse: s.endpoint });
}
/** À l'ouverture de l'espace : le téléphone redonne son abonnement, car il change parfois tout seul, et une déconnexion l'efface du serveur. */
export async function rappelerAbonnement(cle: string | null): Promise<void> {
  if (cle && possible() && Notification.permission === 'granted' && (await actuel())) await abonner(cle);
}
/** Une notification touchée pendant que l'espace est ouvert : renvoie de quoi arrêter d'écouter. */
export function quandOuvrir(suite: (ou: string) => void): () => void {
  if (!('serviceWorker' in navigator)) return () => {};
  const recevoir = (e: MessageEvent<{ ouvrir?: string } | null>) => { const ou = e.data?.ouvrir; if (typeof ou === 'string') { const u = new URL(ou, location.origin); if (u.origin === location.origin) suite(u.pathname + u.search); } };
  navigator.serviceWorker.addEventListener('message', recevoir);
  return () => navigator.serviceWorker.removeEventListener('message', recevoir);
}

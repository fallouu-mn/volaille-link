// Les notifications de l'espace de Babacar, et rien d'autre : ce fichier ne garde aucune page ni aucune donnée. Il ne sert jamais sur le site des clients.
const ACCUEIL = '/espace';
/** Seulement une page de l'espace, sur notre propre site. */
const page = (voulue) => { try { const u = new URL(String(voulue ?? ACCUEIL), self.location.origin); return u.origin === self.location.origin && /^\/espace(\/|$)/.test(u.pathname) ? u.href : self.location.origin + ACCUEIL; } catch { return self.location.origin + ACCUEIL; } };

self.addEventListener('install', () => { void self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', (e) => {
  let m = {};
  try { m = e.data?.json() ?? {}; } catch { /* un message illisible : on montre quand même quelque chose, le téléphone l'exige */ }
  e.waitUntil(self.registration.showNotification(m.titre || 'Volaille Link', { body: m.texte || 'Ouvrez votre espace.', tag: m.sujet, icon: '/icones/espace-192.png', badge: '/icones/signe.png', lang: 'fr', data: { ou: page(m.ou) } }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const ou = page(e.notification.data?.ou);
  e.waitUntil((async () => {
    const ouvertes = await self.clients.matchAll({ type: 'window' });
    const la = ouvertes.find((c) => /^\/espace(\/|$)/.test(new URL(c.url).pathname));
    if (!la) return self.clients.openWindow(ou);
    // La page déjà ouverte change d'écran elle-même : ce que Babacar est en train d'écrire n'est pas perdu.
    la.postMessage({ ouvrir: ou });
    return la.focus();
  })());
});

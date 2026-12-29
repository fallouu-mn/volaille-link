import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Base } from '../../serveur/base.ts';
import { creerApp } from '../../serveur/app.ts';
import { messageDemande, messageRappel } from '../../serveur/notifications.ts';
import { creerCles } from '../../serveur/push.ts';
import { CHROME, ouvrirNavigateur, servir, type Onglet } from './navigateur.ts';

// Tout ce qu'un PC peut prouver : la vraie notification dans un vrai Chrome. Seul le trajet par Google ou Apple manque, il demande le site en ligne.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : les notifications ne sont pas contrôlées';
const CLE = creerCles().publique, REGLAGES = { whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: [], adresseSite: null, rappelA: '07:30', cleNotifications: CLE };
const RIEN = { demandes: [], aLivrer: [], aRegler: [], enAttente: [], aConfirmer: [], gagneCeMois: 0, pouletsCeMois: 0, semaine: [], gagneAvant: 0, fetes: [], feteActive: null, resteAEncaisser: 0, dettes: [], reserves: [] };
const COMMANDE = { id: 12, reference: 'VL-0012', clientId: 1, nom: 'Awa', nomClient: 'Awa', telephone: '+221770001122', genre: 'PARTICULIER', origine: 'SITE', exemple: false, typeId: 1, nomType: 'Poulet de chair', quantite: 10, pretACuire: false, occasion: null, lieu: 'Yoff', region: 'DAKAR', dateSouhaitee: null, arrivageLe: null, statut: 'NOUVELLE',
  prixVente: 3500, livraisonClient: 0, livraisonOfferte: false, fraisTransport: 0, seuilAvance: 50, creeLe: new Date().toISOString(), confirmeeLe: null, livreeLe: null, annuleeLe: null, reserveeSurId: null, version: 1, parts: [], sommes: [], reglements: [], total: 35000, coutEleveurs: 0, marge: 35000, avance: 0, quantiteRepartie: 0, repartitionComplete: false, recu: 0, reste: 35000, avanceManquante: 0, aRegler: 0 };
const vieille = { id: 1, typeId: 1, nomType: 'Poulet de chair', eleveurId: 1, nomEleveur: 'Modou', zone: 'Keur Massar', eleveurActif: true, poids: null, stock: 60, stockReference: 60, prixEleveur: 3000, prixVente: 3500, photoUrl: null, photoIllustration: false, ageSemaines: null, sexe: null, note: null, visible: true, disponibleLe: null, stockVerifieLe: new Date(Date.now() - 86_400_000).toISOString(), exemple: false, demandes: 0, gardes: 0, reservations: 0, compteLe: null, prevus: null, arrives: null, attentes: 0, enVente: true };
const REPONSES = { '/api/moi': { ok: true }, '/api/espace/offres': [vieille], '/api/espace/eleveurs': [], '/api/espace/types': [], '/api/espace/photos': { disponibles: false }, '/api/espace/reglages': REGLAGES, '/api/espace/aujourdhui': RIEN, '/api/espace/commandes': { commandes: [COMMANDE], comptes: { NOUVELLE: 1, AVANCE_ATTENDUE: 0, RESERVEE: 0, CONFIRMEE: 0, LIVREE: 0, TERMINEE: 0, ANNULEE: 0 }, total: 1 }, '/api/espace/commandes/12': { commande: COMMANDE, offres: [], arrivage: null }, '/api/espace/notifications': { appareils: 1 }, '/api/espace/notifications/essai': { parti: true } };

// Le service de Google est coupé ici : un faux abonnement, gardé par la page comme le vrai. Le reste est le vrai Chrome.
const FAUX = `(()=>{const o=s=>Uint8Array.from(s,c=>c.charCodeAt(0)).buffer;const faire=k=>({endpoint:'https://fcm.googleapis.com/fcm/send/essai',options:{applicationServerKey:k},getKey:n=>o((n==='auth'?'a':'b').repeat(n==='auth'?16:65)),unsubscribe:async()=>{localStorage.removeItem('faux');return true}});
PushManager.prototype.subscribe=async function(q){const k=[...new Uint8Array(q.applicationServerKey)];localStorage.setItem('faux',JSON.stringify(k));return faire(new Uint8Array(k).buffer)};
PushManager.prototype.getSubscription=async function(){const k=localStorage.getItem('faux');return k?faire(new Uint8Array(JSON.parse(k)).buffer):null}})()`;

let nav: Awaited<ReturnType<typeof ouvrirNavigateur>>;
before(async () => { if (!sauter) nav = await ouvrirNavigateur(); });
after(async () => { await nav?.fermer(); });
const ouvrir = async (adresse: string, chemin: string, prepare = FAUX): Promise<Onglet> => { const o = await nav.onglet(390, 844); await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: prepare }); await o.cmd('Page.navigate', { url: adresse + chemin }); return o; };
const bouton = (t: string) => `[...document.querySelectorAll('button')].find(b=>b.textContent===${JSON.stringify(t)}&&!b.disabled)`;
const bloc = `[...document.querySelectorAll('.regl')].find(x=>x.textContent.startsWith('Sur cet appareil')).innerText`;

test('Réglages : activer, essayer, couper ; puis une vraie notification s’affiche, et la toucher ouvre la commande', { skip: sauter }, async () => {
  const s = await servir(REPONSES);
  try {
    const o = await ouvrir(s.adresse, '/espace/reglages'), envois = () => s.recus.filter((r) => r.methode !== 'GET').map((r) => [r.methode, r.chemin, r.corps && JSON.parse(r.corps)]);
    await o.cmd('Browser.grantPermissions', { origin: s.adresse, permissions: ['notifications'] });
    // La page est ouverte avant d'être rechargée : sinon Chrome refuse (« Not attached to an active page »).
    await o.jusqua(`location.pathname==='/espace/reglages'&&document.readyState==='complete'`);
    await o.cmd('Page.reload'); await o.attendre(300);
    await o.jusqua(bouton('Activer'));
    assert.deepEqual(envois(), [], 'rien ne part, et rien n’est demandé, avant l’appui');
    await o.lire(`${bouton('Activer')}.click()`); await o.jusqua(bouton('Envoyer un essai'));
    const abonnement = { adresse: 'https://fcm.googleapis.com/fcm/send/essai', cle: Buffer.from('b'.repeat(65)).toString('base64url'), secret: Buffer.from('a'.repeat(16)).toString('base64url') };
    assert.deepEqual(envois(), [['POST', '/api/espace/notifications', abonnement]]);
    assert.deepEqual(await o.lire(`JSON.parse(localStorage.getItem('faux'))`), [...Buffer.from(CLE, 'base64url')], 'avec la clé du serveur');
    assert.match(await o.lire<string>(bloc), /Activées\./);
    await o.lire(`${bouton('Envoyer un essai')}.click()`); await o.jusqua(`document.querySelector('.toast')?.textContent.includes('Essai envoyé')`);
    assert.deepEqual(envois().at(-1), ['POST', '/api/espace/notifications/essai', { adresse: abonnement.adresse }]);

    // Un message arrive : Chrome réveille notre fichier, qui l'affiche.
    await o.cmd('ServiceWorker.enable');
    const sw = `navigator.serviceWorker.getRegistration('/espace')`;
    assert.equal(await o.lire(`${sw}.then(r=>new URL(r.scope).pathname)`), '/espace', 'il ne touche pas au site des clients');
    const recevoir = async (m: object | string): Promise<void> => { for (const registrationId of o.numeros) await o.cmd('ServiceWorker.deliverPushMessage', { origin: s.adresse, registrationId, data: typeof m === 'string' ? m : JSON.stringify(m) }); };
    const vues = `${sw}.then(r=>r.getNotifications()).then(l=>l.map(n=>({titre:n.title,texte:n.body,sujet:n.tag,ou:new URL(n.data.ou).pathname+new URL(n.data.ou).search})))`;
    const m = messageDemande({ id: 12, quantite: 10, type: 'Poulet de chair', region: 'DAKAR' });
    await o.attendre(300); assert.equal(o.numeros.size, 1, [...o.numeros].join());
    await recevoir(m);
    for (let i = 0; i < 60 && !(await o.lire<unknown[]>(vues)).length; i++) await o.attendre(50);
    assert.deepEqual(await o.lire(vues), [m]);
    await recevoir({ ...messageRappel(1), ou: 'https://voleur.sn/espace' }); await o.attendre(500);
    assert.deepEqual((await o.lire<{ sujet: string; ou: string }[]>(vues)).map((x) => [x.sujet, x.ou]).sort(), [['commande-12', '/espace/commandes?commande=12'], ['rappel', '/espace']], 'jamais une page d’un autre site');

    // La toucher : on rejoue l'appui dans notre fichier, là où Chrome l'envoie.
    const port = new URL(await o.lire<string>(`location.href`)).port;
    const travail = await nav.travailleur(`http://127.0.0.1:${port}/espace-sw.js`);
    await o.lire(`window.__meme=true`);
    await travail(`self.registration.getNotifications({tag:'commande-12'}).then(([n])=>{self.dispatchEvent(new NotificationEvent('notificationclick',{notification:n}))})`);
    await o.jusqua(`document.querySelector('.tete-c')`);
    assert.deepEqual(await o.lire(`[location.pathname+location.search,window.__meme,document.querySelector('.tete-c').parentElement.innerText.includes('Awa')]`), ['/espace/commandes', true, true], 'la page ouverte n’est pas rechargée, et l’adresse est propre');
    assert.deepEqual((await o.lire<{ sujet: string }[]>(vues)).map((x) => x.sujet), ['rappel'], 'la notification touchée disparaît');

    await o.cmd('Page.navigate', { url: `${s.adresse}/espace/reglages` }); await o.jusqua(bouton('Couper'));
    await o.lire(`${bouton('Couper')}.click()`); await o.jusqua(bouton('Activer'));
    assert.deepEqual(envois().at(-1), ['DELETE', '/api/espace/notifications', { adresse: abonnement.adresse }]);
    assert.deepEqual(o.erreurs, []);
  } finally { s.fermer(); }
});

test('une notification qui ouvre l’espace fermé : la bonne commande, ou les stocks à vérifier', { skip: sauter }, async () => {
  const s = await servir(REPONSES);
  try {
    const [c, r] = await Promise.all([ouvrir(s.adresse, '/espace/commandes?commande=12'), ouvrir(s.adresse, messageRappel(1).ou)]);
    await c.jusqua(`document.querySelector('.tete-c')&&location.search===''`);
    await r.jusqua(`document.querySelector('#a-verifier')&&location.search===''`);
    await r.attendre(400);
    assert.ok(await r.lire(`(()=>{const b=document.querySelector('#a-verifier').getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight})()`), 'on voit tout de suite ce qu’il faut vérifier');
    for (const faux of ['abc', '-1', '1.5', '']) { await c.cmd('Page.navigate', { url: `${s.adresse}/espace/commandes?commande=${faux}` }); await c.jusqua(`location.search===''&&document.querySelector('h1')`); assert.ok(await c.lire(`!document.querySelector('.tete-c')`), faux); }
    assert.deepEqual([c.erreurs, r.erreurs], [[], []]);
  } finally { s.fermer(); }
});

test('chaque téléphone lit la phrase qui le concerne, et l’heure du rappel part une seule fois', { skip: sauter }, async () => {
  const s = await servir(REPONSES), sans = await servir({ ...REPONSES, '/api/espace/reglages': { ...REGLAGES, cleNotifications: null } });
  try {
    const iphone = `Object.defineProperty(Navigator.prototype,'userAgent',{get:()=>'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'})`;
    const bloquees = `Object.defineProperty(Notification,'permission',{get:()=>'denied'})`, vieux = `delete window.PushManager`;
    const lire = async (adresse: string, prepare: string, attendu: RegExp, activer: boolean): Promise<void> => {
      const o = await ouvrir(adresse, '/espace/reglages', prepare);
      await o.jusqua(`document.querySelector('.heure-r')`); await o.jusqua(`${bloc}.length>40`);
      assert.match(await o.lire<string>(bloc), attendu); assert.equal(await o.lire(`Boolean(${bouton('Activer')})`), activer, String(attendu));
      assert.ok(await o.lire(`document.documentElement.scrollWidth<=innerWidth`)); assert.deepEqual(o.erreurs, []);
    };
    await Promise.all([lire(s.adresse, iphone, /écran d’accueil :[\s\S]*Partager[\s\S]*Activer/, false), lire(s.adresse, bloquees, /bloquées/, false), lire(s.adresse, vieux, /ne reçoit pas/, false), lire(sans.adresse, FAUX, /Pas encore réglées sur le serveur/, false)]);
    s.recus.length = 0;
    const o = await ouvrir(s.adresse, '/espace/reglages'), envois = () => s.recus.filter((r) => r.methode === 'PATCH').map((r) => JSON.parse(r.corps));
    await o.jusqua(`document.querySelector('.heure-r')`);
    const ecrire = (h: string) => o.lire(`(()=>{const c=document.querySelector('.heure-r');c.focus();Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(c,'${h}');c.dispatchEvent(new Event('input',{bubbles:true}))})()`);
    const partie = async (combien: number) => { for (let i = 0; i < 80 && envois().length < combien; i++) await o.attendre(50); await o.attendre(300); };
    await o.cmd('Emulation.setFocusEmulationEnabled', { enabled: true });
    await ecrire('06:30'); await ecrire('06:45'); assert.deepEqual(envois(), [], 'pas à chaque chiffre');
    await o.lire(`document.querySelector('.heure-r').blur()`); await partie(1);
    assert.deepEqual(envois(), [{ rappelA: '06:45' }]);
    // Sur Android, le champ garde la main après le choix : l'heure part quand même.
    await ecrire('08:10'); await partie(2);
    assert.deepEqual(envois(), [{ rappelA: '06:45' }, { rappelA: '08:10' }]);
  } finally { s.fermer(); sans.fermer(); }
});

test('version d’essai : dans un vrai navigateur, le formulaire ouvre le site, avec son signe qui ne gêne rien', { skip: sauter }, async () => {
  // Le vrai serveur, sans base : la page d'entrée ne lit que le compteur de mots de passe.
  const base = { query: async () => ({ rows: [{ essais: 1 }], rowCount: 1 }) } as unknown as Base;
  const app = await creerApp(base, { essai: { motDePasse: 'poulet-bleu-du-lundi', whatsapp: '+221770009999' } });
  try {
    const adresse = await app.listen({ port: 0, host: '127.0.0.1' }), o = await ouvrir(adresse, '/conditions', '');
    const entrer = (mot: string) => o.lire(`(()=>{document.querySelector('input[name=mot]').value='${mot}';document.querySelector('button').click()})()`);
    await o.jusqua(`document.querySelector('input[name=mot]')`);
    assert.ok(await o.lire(`document.documentElement.scrollWidth<=innerWidth`));
    await entrer('faux'); await o.jusqua(`document.querySelector('.e')?.textContent==='Ce n’est pas le bon mot de passe.'`);
    await entrer('poulet-bleu-du-lundi'); await o.jusqua(`document.querySelector('#root,#racine')?.children.length`);
    assert.equal(await o.lire('location.pathname'), '/conditions', 'la page demandée au départ');
    assert.equal(await o.lire(`(()=>{const b=[...document.body.children].find(x=>x.textContent==='Essai : poulets inventés'),r=b.getBoundingClientRect();return r.top===0&&r.height<24&&r.left>0&&r.right<innerWidth&&getComputedStyle(b).pointerEvents==='none'})()`), true);
  } finally { app.server.closeAllConnections(); await app.close(); }
});

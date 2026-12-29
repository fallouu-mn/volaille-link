import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import sharp from 'sharp';
import type { Accueil, OffrePublique } from '../../partage/modeles.ts';
import { CHROME, ouvrirNavigateur, servir, type Onglet } from './navigateur.ts';

// Aucun passage ne laisse un écran bloqué, vide ou qu'on ne peut pas toucher. En décembre 2026, le tracé vert restait sur la page « L'expert » une fois sa course finie,
// et l'ancien test ne le voyait pas : il regardait seulement si quelque chose bougeait encore. Celui-ci regarde aussi l'image de l'écran.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : les passages ne sont pas contrôlés';
const OFFRES: OffrePublique[] = [1, 2, 3, 4].map((id) => ({ id, typeId: id, nomFr: `Type ${id}`, nomWo: `Type ${id}`, zone: 'Rufisque', poids: '1,5 kg', stock: 400 + id, stockReference: 500, photoUrl: null, photoIllustration: false, ageSemaines: null, sexe: null, disponibleLe: null, stockVerifieLe: new Date().toISOString() }));
const ACCUEIL: Accueil = { disponibles: 1610, whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: ['WAVE'], types: [], fete: null, vocalUrl: null, vocalTexteFr: null, vocalTexteWo: null, experience: null, photoUrl: null, visageUrl: null, photoTravailUrl: null, photoLivraisonUrl: null, avis: [] };

let nav: Awaited<ReturnType<typeof ouvrirNavigateur>>, site: Awaited<ReturnType<typeof servir>>;
before(async () => { if (!sauter) [nav, site] = await Promise.all([ouvrirNavigateur(), servir({ '/api/public/accueil': ACCUEIL, '/api/public/offres': OFFRES })]); });
after(async () => { site?.fermer(); await nav?.fermer(); });

const PAGES = { '/': '.hero', '/poulets': '.liste-offres', '/offre/1': '.fiche', '/babacar': '.apropos', '/confidentialite': '.vp' } as const;
type Page = keyof typeof PAGES;
/** Le lien vers une page, là où un client le touche. Une fiche s'ouvre seulement depuis une offre. */
const lien = (l: number, vers: Page) => (vers === '/' ? (l < 760 ? 'nav.bas a[href="/"]' : 'header .logo') : vers === '/confidentialite' ? 'footer a[href="/confidentialite"]' : vers === '/offre/1' ? 'main a[href="/offre/1"]' : `${l < 760 ? 'nav.bas' : 'header nav'} a[href="${vers}"]`);
const menes = (de: Page, vers: Page) => de !== vers && (vers !== '/offre/1' || de === '/' || de === '/poulets');

/** Ce qui ne va pas à l'écran, ou rien. */
const DEFAUT = `(()=>{const m=document.querySelector('main'),tr=document.querySelector('.trace path');if(!m||!tr)return 'page vide';
const q=${JSON.stringify(PAGES)}[location.pathname];if(!m.querySelector(q))return 'pas la bonne page';if([...m.querySelectorAll('${Object.values(PAGES).join(',')}')].some(e=>!e.matches(q)))return 'deux pages à la fois';
if(tr.getAnimations().length||parseFloat(getComputedStyle(tr).strokeDashoffset)!==1)return 'le tracé vert est encore là';
if(document.getAnimations().some(a=>!a.animationName&&!(a instanceof CSSTransition)&&m.contains(a.effect.target)))return 'une transition n’est pas finie';
const s=getComputedStyle(m);if(s.opacity!=='1'||s.transform!=='none')return 'page décalée ou transparente';
const e=document.elementFromPoint(innerWidth/2,innerHeight/2);if(!e?.closest('main,footer'))return 'quelque chose couvre la page';
const b=document.querySelector(innerWidth<760?'nav.bas a[href="/poulets"]':'header nav a[href="/poulets"]'),r=b.getBoundingClientRect();if(!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))return 'le menu ne se touche pas';return ''})()`;
/** La page n'a rien pu faire pendant un moment : ni minuterie, ni image. Mesuré sur un PC chargé : de 2 à 12 secondes d'un coup, puis l'écran juste aussitôt. */
class Figee extends Error {}
/** Un passage pendant lequel la page était figée ne prouve rien : on le refait, avec la même limite. Si c'est le site qui la fige, elle l'est à chaque fois et l'essai échoue. */
async function passer(passage: () => Promise<void>): Promise<void> {
  for (let fois = 1; ; fois++) try { return await passage(); } catch (e) { if (!(e instanceof Figee) || fois === 3) throw e; }
}
/** Attend l'écran juste. La limite du site est de 1,2 s après le dernier geste ; le reste est pour un PC chargé. */
async function sain(o: Onglet, nom: string, vers?: Page, limite = 1200): Promise<void> {
  const [mal, figee] = await o.lire<[string, number]>(`new Promise(r=>{const t=performance.now();let avant=t,trou=0;const f=()=>{const m=performance.now();trou=Math.max(trou,m-avant);avant=m;const d=${DEFAUT};if(!d||m-t>${limite + 300})r([d,Math.round(trou)]);else setTimeout(f,25)};f()})`);
  if (mal && figee > 300) throw new Figee(`${nom} : ${mal}, page figée ${figee} ms`);
  assert.equal(mal, '', nom);
  if (vers) assert.equal(await o.lire('location.pathname'), vers, nom);
  // L'image elle-même : une seule couleur partout, c'est un écran couvert ou vide, quoi que dise la page.
  const { data } = await o.cmd('Page.captureScreenshot', { format: 'jpeg', quality: 60 });
  const points = await sharp(Buffer.from(data, 'base64')).resize(32, 32, { fit: 'fill' }).removeAlpha().raw().toBuffer(), combien = new Map<string, number>();
  for (let i = 0; i < points.length; i += 3) { const c = [0, 1, 2].map((k) => points[i + k]! >> 4).join(); combien.set(c, (combien.get(c) ?? 0) + 1); }
  assert.ok(Math.max(...combien.values()) < 32 * 32 * 0.93, `${nom} : l’écran n’a qu’une couleur`);
}
const ouvrir = async (o: Onglet, ou: string): Promise<void> => { await o.cmd('Page.navigate', { url: site.adresse + ou }); await o.jusqua(`document.readyState==='complete'&&location.pathname===${JSON.stringify(ou)}&&document.querySelector('nav.bas a[href^="https://wa.me"]')`); };
/** Des appuis et des attentes, l'un après l'autre, dans la page. */
const faire = (o: Onglet, gestes: (string | number)[]) => o.lire(`(async()=>{${gestes.map((g) => (typeof g === 'number' ? `await new Promise(r=>setTimeout(r,${g}));` : g === 'retour' ? 'history.back();' : g.startsWith('!') ? `${g.slice(1)};` : `document.querySelector(${JSON.stringify(g)})?.click();`)).join('')}})()`);
const nouvelOnglet = async (l: number, h: number): Promise<Onglet> => {
  const o = await nav.onglet(l, h);
  await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `try{sessionStorage.setItem('vl-vu','1')}catch{}` });
  return o;
};

test('aucun passage ne laisse un écran bloqué, vide ou qu’on ne peut pas toucher', { skip: sauter }, async (t) => {
  // Quatre fenêtres à la fois : deux largeurs, et pour chacune la moitié des pages de départ.
  const comptes = await Promise.all(([[390, 844, 0], [390, 844, 1], [1280, 800, 0], [1280, 800, 1]] as const).map(async ([l, h, moitie]) => {
    const o = await nouvelOnglet(l, h), toutes = Object.keys(PAGES) as Page[], departs = moitie ? toutes.slice(2) : toutes.slice(0, 2), E = lien(l, '/babacar'), P = lien(l, '/poulets'), H = lien(l, '/');
    let n = 0;
    const essai = async (nom: string, de: Page, gestes: (string | number)[], vers?: Page, limite?: number) => { await passer(async () => { await ouvrir(o, de); await faire(o, gestes); await sain(o, `${l} px, de ${de}, ${nom}`, vers, limite); }); n++; };
    // Chaque page vers chaque autre, puis le retour.
    for (const de of departs) for (const vers of toutes) if (menes(de, vers)) {
      await passer(async () => {
        await ouvrir(o, de); await faire(o, [lien(l, vers)]); await sain(o, `${l} px, de ${de}, vers ${vers}`, vers);
        await faire(o, ['retour']); await sain(o, `${l} px, retour de ${vers} vers ${de}`, de);
      }); n += 2;
    }
    for (const de of departs) {
      const A = de === '/babacar' ? H : E, vers = de === '/babacar' ? '/' : '/babacar';
      await essai('double appui', de, [A, A], vers);
      await essai('deuxième appui pendant le passage', de, [A, 60, A], vers);
      await essai('retour pendant le tracé', de, [A, 150, 'retour'], de);
      await essai('retour au milieu du tracé', de, [A, 335, 'retour'], de);
      await essai('depuis le bas de la page', de, ['!scrollTo({top:99999,behavior:"instant"})', 60, A], vers);
      await essai('appuis rapides partout', de, [E, 90, P, 90, H, 90, E, 90, P, 340, E, 340, H], '/');
    }
    if (moitie) { assert.deepEqual(o.erreurs, []); return n; }
    // La carte attend des réponses qui n'arrivent pas : on quitte la page pendant ce temps.
    await o.cmd('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }] });
    for (const attente of [100, 700]) await essai(`carte en cours, ${attente} ms`, '/', ['!document.querySelector(".geo").scrollIntoView({behavior:"instant"})', attente, E], '/babacar');
    await o.cmd('Fetch.disable');
    // Un réseau lent : la page est à peine là, les poulets n'ont pas encore répondu.
    await o.cmd('Network.enable'); await o.cmd('Network.setCacheDisabled', { cacheDisabled: true });
    await o.cmd('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 150_000, uploadThroughput: 50_000 });
    for (const [de, geste, vers] of [['/', E, '/babacar'], ['/poulets', E, '/babacar'], ['/babacar', H, '/'], ['/', P, '/poulets']] as const) {
      await passer(async () => { await o.cmd('Page.navigate', { url: site.adresse + de }); for (let i = 0; i < 4; i++) await o.jusqua(`location.pathname==='${de}'&&document.querySelector('main h1')`).catch((e) => { if (i === 3) throw e; });
      await faire(o, [geste, 80, geste]); await sain(o, `${l} px, réseau lent, de ${de} vers ${vers}`, vers); }); n++;
    }
    await o.cmd('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 });
    await faire(o, [E]); await sain(o, `${l} px, réseau coupé`, '/babacar'); n++;
    assert.deepEqual(o.erreurs, []);
    return n;
  }));
  const [petit, grand] = [comptes[0]! + comptes[1]!, comptes[2]! + comptes[3]!];
  assert.ok(petit > 50 && grand > 50, `passages : ${comptes}`);
  t.diagnostic(`${petit} passages à 390 px, ${grand} à 1280 px`);
});

test('une transition qui ne finit jamais est coupée : la page s’affiche en 1,2 seconde', { skip: sauter }, async () => {
  const o = await nouvelOnglet(390, 844), E = lien(390, '/babacar'), P = lien(390, '/poulets');
  // Le navigateur « perd » les animations : elles restent arrêtées au début et ne préviennent jamais.
  await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `const vrai=Element.prototype.animate;Element.prototype.animate=function(...a){if(window.__casse)throw new Error('panne');const x=vrai.apply(this,a);x.pause();return x}` });
  for (const [de, geste, vers] of [['/', E, '/babacar'], ['/', P, '/poulets'], ['/poulets', lien(390, '/offre/1'), '/offre/1']] as const) { await ouvrir(o, de); await faire(o, [geste]); await sain(o, `animation perdue, vers ${vers}`, vers); }
  // Le navigateur refuse toute animation : la page s'affiche sans elle.
  await ouvrir(o, '/'); await o.lire('window.__casse=true'); await faire(o, [E]); await sain(o, 'animation refusée', '/babacar');
});

test('une page en panne ne vide pas l’écran : le menu reste, et les autres pages s’ouvrent', { skip: sauter }, async () => {
  const casse = await servir({ '/api/public/accueil': { ...ACCUEIL, moyensPaiement: null }, '/api/public/offres': OFFRES });
  try {
    const o = await nouvelOnglet(390, 844);
    await o.cmd('Page.navigate', { url: `${casse.adresse}/` });
    await o.jusqua(`document.querySelector('main .seule h1')&&document.querySelector('main .seule button')&&document.querySelector('nav.bas a[href^="https://wa.me"]')`);
    await faire(o, [lien(390, '/babacar')]); await sain(o, 'après une panne', '/babacar');
  } finally { casse.fermer(); }
});

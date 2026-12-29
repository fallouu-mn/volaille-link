import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Accueil, OffrePublique } from '../../partage/modeles.ts';
import { CHROME, ouvrirNavigateur, servir, type Onglet } from './navigateur.ts';

// Les cinq transitions et le bouton retour, dans un vrai navigateur, sur téléphone et sur ordinateur.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : les transitions ne sont pas contrôlées';
const OFFRES: OffrePublique[] = [1, 2, 3, 4].flatMap((typeId) => [0, 4].map((plus) => ({ id: typeId + plus, typeId, nomFr: `Type ${typeId}`, nomWo: `Type ${typeId}`, zone: plus ? 'Rufisque' : 'Keur Massar', poids: '1,5 kg', stock: 400 + typeId + plus, stockReference: 500, photoUrl: null, photoIllustration: false, ageSemaines: null, sexe: null, disponibleLe: null, stockVerifieLe: new Date().toISOString() })));
const ACCUEIL: Accueil = { disponibles: 3236, whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: ['WAVE'], types: [], fete: null, vocalUrl: null, vocalTexteFr: null, vocalTexteWo: null, experience: null, photoUrl: null, visageUrl: null, photoTravailUrl: null, photoLivraisonUrl: null, avis: [] };

let nav: Awaited<ReturnType<typeof ouvrirNavigateur>>, site: Awaited<ReturnType<typeof servir>>;
before(async () => { if (!sauter) [nav, site] = await Promise.all([ouvrirNavigateur(), servir({ '/api/public/accueil': ACCUEIL, '/api/public/offres': OFFRES })]); });
after(async () => { site?.fermer(); await nav?.fermer(); });

const PRET = `document.readyState==='complete'&&document.querySelector('nav.bas a[href^="https://wa.me"]')`;
const ouvrir = async (o: Onglet, ou: string): Promise<void> => { await o.cmd('Page.navigate', { url: site.adresse + ou }); await o.jusqua(`location.pathname===${JSON.stringify(ou)}&&${PRET}`); await o.lire('document.fonts.ready.then(()=>1)'); await o.attendre(150); };
/** Lance un passage, et rend sa durée en millisecondes quand la page est arrivée et que plus rien ne bouge. Le rideau, la scène et le compteur ne comptent pas. */
const passer = (o: Onglet, geste: string, arrive: string) => o.lire<number>(`new Promise((r,j)=>{const t=performance.now();${geste};const f=()=>{const a=document.getAnimations().filter(x=>x.playState==='running'&&(/^(feuille|voile)/.test(x.animationName??'')||!x.animationName&&!(x instanceof CSSTransition)));if((${arrive})&&!a.length)r(Math.round(performance.now()-t));else if(performance.now()-t>4000)j(new Error('jamais arrivé'));else requestAnimationFrame(f)};requestAnimationFrame(f)})`);
const toucher = (q: string) => `document.querySelector(${JSON.stringify(q)}).click()`;

for (const [l, h] of [[390, 844], [1280, 800]] as const) {
  const menu = l < 760 ? 'nav.bas' : 'header nav';
  test(`les cinq transitions et le retour, ${l} px`, { skip: sauter }, async (t) => {
    const o = await nav.onglet(l, h), durees: Record<string, number> = {};
    // 1. Le rideau : à la première ouverture seulement.
    await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `window.__r=[];for(const t of ['animationstart','animationend'])addEventListener(t,e=>{if(e.target.closest?.('.rideau'))__r.push(e.timeStamp)},true)` });
    await ouvrir(o, '/'); await o.jusqua(`!document.querySelector('.rideau')`);
    durees.rideau = await o.lire<number>('Math.round(__r.at(-1)-__r[0])');
    assert.ok(durees.rideau > 200 && durees.rideau < 1000, `rideau : ${durees.rideau} ms`);
    await ouvrir(o, '/'); assert.equal(await o.lire('__r.length'), 0, 'pas de rideau à la deuxième ouverture');

    // 2, 3, 4. Le dépliage, le tracé vert, le zoom. Le retour est plus court, et retrouve la page à la même hauteur.
    for (const [nom, depart, q, arrive, pageDepart] of [['dépliage', '/', '.dispo .btn', '.dtop', '.hero'], ['tracé vert', '/', `${menu} a[href="/babacar"]`, '.apropos', '.hero'], ['zoom depuis l’accueil', '/', '.lignes .offre:nth-child(2)', '.fiche', '.hero'], ['zoom depuis la liste', '/poulets', '.rangs .offre:nth-child(6)', '.fiche', '.dtop']] as const) {
      await ouvrir(o, depart);
      // Le menu ne bouge pas : on descend d'abord dans la page.
      await o.lire(nom === 'tracé vert' ? `scrollTo({top:700,behavior:'instant'})` : `document.querySelector('main ${q}').scrollIntoView({block:'center',behavior:'instant'})`); await o.attendre(120);
      const hauteur = await o.lire<number>('scrollY'), aller = durees[nom] = await passer(o, toucher(q), `document.querySelector('main ${arrive}')`);
      assert.ok(aller > 200 && aller < 1000, `${nom} : ${aller} ms`);
      assert.equal(await o.lire('scrollY'), 0, `${nom} : la nouvelle page commence en haut`);
      const retour = await passer(o, 'history.back()', `document.querySelector('main ${pageDepart}')`);
      assert.ok(retour < aller, `${nom} : retour en ${retour} ms`);
      assert.equal(await o.lire('location.pathname'), depart);
      await o.attendre(150);
      assert.ok(Math.abs(await o.lire<number>('scrollY') - hauteur) < 60, `${nom} : hauteur perdue au retour`);
      if (await o.lire(`document.querySelector('.trace path').getAnimations().length`)) assert.fail('le tracé vert reste à l’écran');
    }

    // 5. La pile de couleurs. Le retour du téléphone ferme le formulaire et reste sur la fiche, avec ce qui était choisi.
    await ouvrir(o, '/poulets'); await passer(o, toucher('.rangs .offre'), `document.querySelector('.fiche')`);
    await o.lire(toucher('.vite button:nth-child(3)'));
    durees.pile = await passer(o, toucher('.agir .btn'), `document.querySelector('dialog[open]')`);
    assert.ok(durees.pile > 200 && durees.pile < 1000, `pile : ${durees.pile} ms`);
    await o.lire('history.back()'); await o.jusqua(`!document.querySelector('dialog[open]')`);
    assert.deepEqual(await o.lire('[location.pathname,document.querySelector(".pas-q input").value,getComputedStyle(document.documentElement).overflowY!=="hidden"]'), ['/offre/1', '10', true]);
    await o.lire('history.back()'); await o.jusqua(`document.querySelector('main .dtop')`);
    assert.equal(await o.lire('location.pathname'), '/poulets', 'un deuxième retour revient à la liste');

    // Le bouton « Retour » de la fiche, et un appui pendant une transition.
    await passer(o, toucher('.rangs .offre'), `document.querySelector('.fiche')`); await o.lire(toucher('.retour')); await o.jusqua(`location.pathname==='/poulets'&&document.querySelector('main .dtop')`);
    await o.lire(`(()=>{${toucher(`${menu} a[href="/babacar"]`)};setTimeout(()=>{${toucher(`${menu} a[href="/poulets"]`)}},120)})()`); await o.attendre(1300);
    assert.ok(await o.lire(`location.pathname==='/poulets'&&!!document.querySelector('main .dtop')&&!document.querySelector('.apropos')`), 'le deuxième appui gagne');
    assert.deepEqual(o.erreurs, []);
    t.diagnostic(`${l} px, en millisecondes : ${JSON.stringify(durees)}`);
  });
}

test('« réduire les animations » : chaque page s’ouvre et se quitte sans mouvement', { skip: sauter }, async () => {
  const o = await nav.onglet(390, 844);
  await o.cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await ouvrir(o, '/'); assert.equal(await o.lire(`document.querySelector('.rideau')`), null);
  for (const [q, arrive] of [['nav.bas a[href="/poulets"]', '.dtop'], ['.rangs .offre', '.fiche'], ['nav.bas a[href="/babacar"]', '.apropos']] as const) {
    await o.lire(toucher(q)); await o.jusqua(`document.querySelector('main ${arrive}')`);
    assert.equal(await o.lire(`document.getAnimations().filter(a=>a.playState==='running').length`), 0, arrive);
  }
  for (const depart of ['.fiche', '.dtop', '.hero']) { await o.lire('history.back()'); await o.jusqua(`document.querySelector('main ${depart}')`); }
});

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { jourDakar, plusJours } from '../../partage/metier.ts';
import type { Accueil, OffrePublique } from '../../partage/modeles.ts';
import { CHROME, ouvrirNavigateur, servir } from './navigateur.ts';

// La fête, les avis et le pied de page dans un vrai navigateur, avec des réponses d'essai.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : la page n’est pas contrôlée';
const offre = (id: number, plus: Partial<OffrePublique> = {}): OffrePublique => ({ id, typeId: 1, nomFr: 'Poulet de chair', nomWo: 'Ginaaru yàpp', zone: 'Keur Massar', poids: null, stock: 60, stockReference: 60, photoUrl: null, photoIllustration: false, ageSemaines: null, sexe: null, disponibleLe: null, stockVerifieLe: new Date().toISOString(), ...plus });
const avis = (id: number, texte: string): Accueil['avis'][number] => ({ id, texte, genre: 'PARTICULIER', zone: 'Pikine', nom: `Client ${id}` });
const ACCUEIL: Accueil = { disponibles: 60, whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: ['WAVE'], types: [], vocalUrl: null, vocalTexteFr: null, vocalTexteWo: null, experience: null, photoUrl: null, visageUrl: null, photoTravailUrl: null, photoLivraisonUrl: null,
  fete: { code: 'KORITE', nomFr: null, nomWo: null, texteFr: null, texteWo: null, jour: plusJours(jourDakar(), 12), confirmee: false }, avis: [avis(1, 'Un.'), avis(2, 'Deux.'), avis(3, 'Trois.')] };
const OFFRES = [offre(1), offre(2, { disponibleLe: plusJours(jourDakar(), 4) }), offre(3, { disponibleLe: plusJours(jourDakar(), 9) }), offre(4, { disponibleLe: plusJours(jourDakar(), 2), stock: 0 }), offre(5, { disponibleLe: plusJours(jourDakar(), 12) }), offre(6, { disponibleLe: plusJours(jourDakar(), 15) })]; // 5 et 6 : prêts le jour de la fête et après, donc pas pour elle
let nav: Awaited<ReturnType<typeof ouvrirNavigateur>>;
before(async () => { if (!sauter) nav = await ouvrirNavigateur(); });
after(async () => { await nav?.fermer(); });
const ouvrir = async (l: number, h: number, accueil: Partial<Accueil> = {}, calme = false, ou = '/') => {
  const s = await servir({ '/api/public/accueil': { ...ACCUEIL, ...accueil }, '/api/public/offres': OFFRES }), o = await nav.onglet(l, h);
  if (calme) await o.cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `sessionStorage.setItem('vl-vu','1')` });
  await o.cmd('Page.navigate', { url: s.adresse + ou }); await o.jusqua(`document.querySelector('footer .btn')`); await o.lire('document.fonts.ready.then(()=>1)');
  return { o, s, vers: async (e: string) => { await o.lire(`document.querySelector('${e}').scrollIntoView({block:'center',behavior:'instant'})`); await o.attendre(250); }, fermer: async () => { assert.deepEqual(o.erreurs, []); await o.fermer(); s.fermer(); } };
};
const BOUGE = `document.getAnimations().filter(a=>a.playState==='running'&&a.effect.target?.closest('ZONE')).length`;
const bouge = (zone: string) => BOUGE.replace('ZONE', zone);

test('la fête : ses jours, ses vrais arrivages encore ouverts, et tout s’arrête hors de l’écran', { skip: sauter }, async () => {
  for (const [l, h] of [[390, 844], [1280, 800]] as const) {
    const { o, vers, fermer } = await ouvrir(l, h);
    await vers('.fete'); await o.jusqua(`document.querySelector('.fete .defile svg')`); await o.attendre(1300);
    assert.deepEqual(await o.lire(`[document.querySelector('.fete .n').textContent,[...document.querySelectorAll('.fete .pile a')].map(a=>a.getAttribute('href')),document.querySelectorAll('.fete .pile .on').length]`), ['12', ['/offre/2', '/offre/3'], 1]);
    assert.ok(await o.lire<number>(bouge('.fete')) > 20);
    // Les arrivages tournent un par un.
    await o.jusqua(`document.querySelectorAll('.fete .pile a')[1].classList.contains('on')`);
    // Un changement d'arrivage déjà commencé finit en 0,7 s ; après, plus rien.
    await vers('.gros'); await o.attendre(900); assert.equal(await o.lire(bouge('.fete')), 0, 'hors de l’écran');
    await fermer();
  }
});

test('« réduire les animations » : la fête, tous les avis et le pied de page se voient, et rien ne bouge', { skip: sauter }, async () => {
  const { o, vers, fermer } = await ouvrir(390, 844, {}, true);
  await vers('.fete'); await o.jusqua(`document.querySelector('.fete .defile svg')`);
  assert.deepEqual(await o.lire(`[...document.querySelectorAll('.fete .pile a, .avis .un')].map(e=>e.checkVisibility({visibilityProperty:true,opacityProperty:true}))`), Array(5).fill(true));
  assert.deepEqual(await o.lire(`[document.querySelectorAll('.avis .cmd').length,document.querySelector('footer').classList.contains('colle')]`), [0, false]);
  for (const e of ['.fete', '.avis', 'footer']) { await vers(e); assert.equal(await o.lire(bouge(e)), 0, e); }
  await fermer();
});

test('les avis : boutons, flèches, doigt et pause ; la hauteur ne change jamais', { skip: sauter }, async () => {
  for (const [l, h] of [[320, 640], [1280, 800]] as const) {
    const { o, vers, fermer } = await ouvrir(l, h, { avis: [avis(1, 'Un.'), avis(2, 'Un avis plus long. '.repeat(9).trim()), avis(3, '« Trois. »')] });
    await vers('.avis .tour'); await o.jusqua(`document.querySelector('.avis .corde .dod')`);
    const ici = () => o.lire<string>(`document.querySelector('.avis .un.on figcaption b').textContent`), haut = () => o.lire<number>(`document.querySelector('.avis').offsetHeight`), depart = await haut();
    const bouton = async (nom: string) => { await o.lire(`document.querySelector('.avis [aria-label="${nom}"]').click()`); await o.attendre(120); };
    await bouton('Avis suivant'); assert.equal(await ici(), 'Client 2'); assert.equal(await haut(), depart);
    await bouton('Avis précédent'); await bouton('Avis précédent'); assert.equal(await ici(), 'Client 3', 'le tour continue');
    assert.match(await o.lire<string>(`document.querySelector('.avis .un.on blockquote').textContent`), /^«\u00a0Trois\.\u00a0»$/, 'des guillemets une seule fois');
    await o.lire(`document.querySelector('.avis [aria-label="Avis suivant"]').focus()`); await o.cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight' }); await o.attendre(120); assert.equal(await ici(), 'Client 1');
    await o.lire(`(()=>{const t=document.querySelector('.avis .tour'),e=(n,x)=>t.dispatchEvent(new PointerEvent(n,{bubbles:true,clientX:x,pointerType:'touch'}));e('pointerdown',200);e('pointerup',120)})()`); await o.attendre(120); assert.equal(await ici(), 'Client 2', 'glisser vers la gauche');
    // En marche, le poulet avance ; en pause, il s'arrête.
    const place = () => o.lire<string>(`document.querySelector('.avis .corde > g:last-of-type').getAttribute('transform')`), a = await place(); await o.attendre(400); const b = await place(); assert.notEqual(a, b);
    await bouton('Mettre en pause'); const c = await place(); await o.attendre(400); assert.equal(await place(), c); assert.equal(await o.lire(bouge('.avis .corde')), 0);
    await bouton('Reprendre'); await o.lire(`scrollTo({top:0,behavior:'instant'})`); await o.attendre(300); const d = await place(); await o.attendre(400); assert.equal(await place(), d, 'hors de l’écran, il attend');
    assert.equal(await o.lire('document.documentElement.scrollWidth>innerWidth'), false);
    await fermer();
  }
});

test('le fil des avis part du trait de la marge : un seul trait, sans trou, à toutes les largeurs', { skip: sauter }, async () => {
  for (const [l, h] of [[320, 640], [390, 844], [768, 1024], [1280, 800], [1920, 1080]] as const) for (const [combien, fixe] of [[3, false], [1, false], [3, true]] as const) {
    const { o, fermer } = await ouvrir(l, h, { avis: ACCUEIL.avis.slice(0, combien) }, fixe);
    for (const place of [0.95, 0.75, 0.4, 0.1]) {
      // Le fil des avis à cette hauteur de l'écran, puis ce qu'on voit : où finit le trait de la marge, et où commence celui des avis.
      await o.lire(`scrollBy({top:document.querySelector('.avis .corde').getBoundingClientRect().top+86-innerHeight*${place},behavior:'instant'})`); await o.jusqua(`document.querySelector('.avis .lien-m')`); await o.attendre(250);
      const [trou, x, y, vers] = await o.lire<number[]>(`(()=>{const m=document.querySelector('.suivi .fil.marge path'),c=m.getScreenCTM(),long=m.getTotalLength(),q=long*(1-parseFloat(m.style.strokeDashoffset||0)),v=document.querySelector('.avis .lien-m'),k=v.getScreenCTM(),a=v.getPointAtLength(0).matrixTransform(k),b=v.getPointAtLength(v.getTotalLength()).matrixTransform(k),fin=m.getPointAtLength(Math.min(long,q)).matrixTransform(c);let pres=1e9;for(let i=0;i<=400;i++){const p=m.getPointAtLength(Math.min(long,q)*i/400).matrixTransform(c);pres=Math.min(pres,Math.abs(p.x-a.x)+Math.max(0,Math.abs(p.y-a.y)-long/400))}return [a.y-fin.y,pres,b.y,b.x-document.querySelector('.avis .corde').getBoundingClientRect().left]})()`) as [number, number, number, number];
      const quoi = `${l} px, ${combien} avis, à ${place}${fixe ? ', immobile' : ''}`;
      assert.ok(trou <= 3, `${quoi} : ${trou} px de vide`); assert.ok(x <= 2, `${quoi} : à ${x} px du trait`); assert.ok(Math.abs(vers) <= 1 && y > 0, quoi);
    }
    assert.equal(await o.lire('document.documentElement.scrollWidth>innerWidth'), false);
    await fermer();
  }
});

test('un seul avis : rien ne défile, aucun bouton ; sans avis, aucune partie', { skip: sauter }, async () => {
  const un = await ouvrir(390, 844, { avis: [avis(1, 'Un.')] });
  await un.vers('.avis'); await un.o.jusqua(`document.querySelector('.avis .corde .dod')`);
  const place = `document.querySelector('.avis .corde > g').getAttribute('transform')`, a = await un.o.lire(place); await un.o.attendre(500);
  assert.deepEqual([await un.o.lire(place), await un.o.lire(bouge('.avis')), await un.o.lire(`document.querySelectorAll('.avis button').length`)], [a, 0, 0]);
  await un.fermer();
  const { o, fermer } = await ouvrir(390, 844, { avis: [], fete: null });
  assert.equal(await o.lire(`document.querySelectorAll('.avis,.fete').length`), 0);
  await fermer();
});

test('le pied de page : découvert à la fin, jamais caché au clavier ni par le menu du bas, et le fil vibre', { skip: sauter }, async () => {
  for (const [l, h] of [[320, 640], [390, 844], [768, 1024], [1280, 1100], [1920, 1300]] as const) {
    // Babacar répond à toute heure : le point vert bat, que l'essai soit lancé le jour ou la nuit.
    const { o, fermer } = await ouvrir(l, h, { heureDebut: 0, heureFin: 24 });
    const colle = await o.lire<boolean>(`document.querySelector('footer').classList.contains('colle')`);
    assert.equal(colle, await o.lire<boolean>(`document.querySelector('footer').offsetHeight<=innerHeight`), `${l} px`);
    if (l >= 1280) assert.ok(colle, `${l} px : il se découvre sous la page`);
    // En haut de la page, il ne bouge pas : personne ne le voit.
    assert.equal(await o.lire(bouge('footer')), 0);
    // Au clavier, tout lien du pied de page se voit quand on y arrive.
    await o.lire(`(()=>{const x=document.querySelector('footer a[href="/babacar"]');x.focus();})()`); await o.attendre(150);
    const vu = (sel: string) => o.lire<string[]>(`(async()=>{const r=[];for(const e of document.querySelectorAll('${sel}')){if(!document.querySelector('footer.colle')||e!==document.activeElement)e.scrollIntoView({block:'nearest',behavior:'instant'});await new Promise(requestAnimationFrame);const b=e.getBoundingClientRect(),t=document.elementFromPoint(b.x+Math.min(b.width/2,20),b.y+b.height/2);if(!t||!(e.contains(t)||t.contains(e)))r.push(e.textContent);if(b.height<43.5)r.push('petit : '+e.textContent)}return r})()`);
    assert.deepEqual(await vu('footer a[href="/babacar"]'), [], `${l} px, au clavier`);
    await o.lire(`scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})`); await o.attendre(300);
    assert.deepEqual(await vu('footer a,footer button'), [], `${l} px`);
    // Le nom s'allume lettre par lettre, puis s'éteint. Le doigt sur le fil le fait vibrer, puis tout redevient calme.
    await o.lire(`scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})`); await o.attendre(2600);
    assert.equal(await o.lire(`document.querySelectorAll('footer .mot .lu').length`), 0);
    const corde = () => o.lire<string>(`document.querySelector('footer .perche path').getAttribute('d')`);
    await o.jusqua(`(()=>{const p=document.querySelector('footer .perche path'),d=p.getAttribute('d');const x=window.__d===d;window.__d=d;return x})()`);
    const calme = await corde(); await o.lire(`(()=>{const e=document.querySelector('.perche'),b=e.getBoundingClientRect();e.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:b.left+b.width/2,clientY:b.bottom-20}))})()`); await o.attendre(120);
    assert.notEqual(await corde(), calme, 'il vibre');
    assert.equal(await o.lire('document.documentElement.scrollWidth>innerWidth'), false, `${l} px : déborde`);
    await fermer();
  }
});

test('« Prochains arrivages » et « Livraison » mènent à leur partie, et « Faire une demande » ouvre le formulaire', { skip: sauter }, async () => {
  const { o, fermer } = await ouvrir(390, 844, {}, false, '/babacar');
  const lien = (h: string) => o.lire(`document.querySelector('footer a[href="${h}"]').click()`), pres = (e: string) => `(()=>{const x=document.querySelector('${e}');return x&&Math.abs(x.getBoundingClientRect().top)<260})()`;
  await lien('/poulets#arrivages'); await o.jusqua(`location.pathname==='/poulets'&&${pres('#arrivages')}`);
  await lien('/#livraison'); await o.jusqua(`location.pathname==='/'&&${pres('#livraison')}`);
  await o.lire(`[...document.querySelectorAll('footer button')].find(b=>b.textContent==='Faire une demande').click()`); await o.jusqua(`document.querySelector('dialog[open]')`);
  await fermer();
});

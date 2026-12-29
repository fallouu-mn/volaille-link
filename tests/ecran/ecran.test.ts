import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, afterEach, before, test } from 'node:test';
import { DEFAUT } from '../../partage/babacar.ts';
import type { Accueil, OffrePublique } from '../../partage/modeles.ts';
import { jourDakar, messageClient, plusJours } from '../../partage/metier.ts';
import { cielDe, CIELS } from '../../site/src/public/ciel.ts';
import { CHROME, construireApercu, ouvrirNavigateur, servir, type Onglet } from './navigateur.ts';
import { malLus } from './lisible.ts';
import { superpositions } from './superpositions.ts';

// Le site construit, dans un vrai navigateur, avec des données d'essai : ni base, ni internet. `npm run verifier` construit le site juste avant.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : les écrans ne sont pas contrôlés';
const HIER = new Date(Date.now() - 864e5).toISOString();
const offre = (id: number, typeId: number, nomFr: string, nomWo: string, plus: Partial<OffrePublique> = {}): OffrePublique => ({ id, typeId, nomFr, nomWo, zone: 'Keur Massar', poids: '1,5 à 1,8 kg', stock: 420, stockReference: 600, photoUrl: null, photoIllustration: false, ageSemaines: null, sexe: null, disponibleLe: null, stockVerifieLe: HIER, ...plus });
const OFFRES = [offre(1, 1, 'Poulet de chair', 'Ginaaru yàpp', { stock: 1250, stockReference: 1300 }), offre(2, 2, 'Poulet du pays', 'Ginaaru réew mi', { stock: 45, photoUrl: '/images/vivant.webp', photoIllustration: true }), offre(3, 3, 'Poulet fermier', 'Ginaaru tool', { stock: 0 }),
  offre(4, 4, 'Coquelet', 'Ginaar gu ndaw', { disponibleLe: '2027-09-10', stock: 300, stockReference: 300 }), offre(5, 1, 'Poulet de chair', 'Ginaaru yàpp', { disponibleLe: '2027-09-12', stock: 0 }), offre(6, 3, 'Poulet fermier', 'Ginaaru tool', { zone: 'Rufisque', stock: 260 })];
const NU: Accueil = { disponibles: 1555, whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: ['ESPECES', 'WAVE', 'ORANGE_MONEY', 'MIXX', 'CARTE', 'CHEQUE'], types: [{ id: 1, nomFr: 'Poulet de chair', nomWo: 'Ginaaru yàpp', descriptionFr: null, descriptionWo: null, photoUrl: null, rare: false }, { id: 2, nomFr: 'Poulet du pays', nomWo: 'Ginaaru réew mi', descriptionFr: null, descriptionWo: null, photoUrl: null, rare: false }], fete: null, vocalUrl: null, vocalTexteFr: null, vocalTexteWo: null, experience: null, photoUrl: null, visageUrl: null, photoTravailUrl: null, photoLivraisonUrl: null, avis: [] };
const PLEIN: Accueil = { ...NU, fete: { code: 'KORITE', nomFr: null, nomWo: null, texteFr: 'Réservez dès maintenant.', texteWo: 'Reserweel léegi.', jour: plusJours(jourDakar(), 12), confirmee: false }, vocalUrl: '/essai.mp3', vocalTexteFr: 'Bonjour, c’est Babacar. Choisissez vos poulets, puis écrivez-moi sur WhatsApp.', vocalTexteWo: 'Salaamaalekum, Babacar laa. Tànnal sa ginaar yi, bind ma ci WhatsApp.', experience: 6, photoUrl: '/images/pret.webp', visageUrl: '/images/pret.webp', photoTravailUrl: '/images/pret.webp', photoLivraisonUrl: '/images/vivant.webp', avis: [{ id: 3, texte: 'Ginaar yu neex.', genre: 'RESTAURANT', zone: 'Rufisque', nom: 'Restaurant Chez Mame Diarra' }, { id: 2, texte: 'Ginaar yu neex lool, yóbbu nañu leen ci waxtu wi. '.repeat(5).trim(), genre: 'PARTICULIER', zone: 'Keur Massar', nom: null }, { id: 1, texte: 'Jërëjëf Babacar.', genre: 'TRAITEUR', zone: null, nom: null }] };

const demande = (d: object, fait?: unknown) => ({ demande: d, fait });
const ACHAT = { quoi: 'offre', offreId: 1, quantite: 60, pretACuire: true };
type Ecran = readonly [nom: string, ou: string, state?: object];
const ECRANS: readonly Ecran[] = [
  ['accueil', '/'], ['poulets', '/poulets'], ['fiche', '/offre/1'], ['fiche avec photo', '/offre/2'], ['fiche épuisée', '/offre/3'], ['fiche arrivage', '/offre/4'], ['fiche arrivage complet', '/offre/5'], ['expert', '/babacar'], ['vie privée', '/confidentialite'], ['conditions générales', '/conditions'], ['mentions légales', '/mentions-legales'], ['page inconnue', '/xyz'],
  ['commande', '/offre/1', demande(ACHAT)], ['réservation trop grande', '/offre/4', demande({ ...ACHAT, offreId: 4, quantite: 301 })], ['arrivage complet', '/offre/5', demande({ ...ACHAT, offreId: 5 })], ['demande libre', '/', demande({ quoi: 'libre', quantite: 200, occasion: 'MARIAGE' })], ['prévenez-moi', '/offre/3', demande({ quoi: 'prevenir', offreId: 3 })],
  ['confirmation', '/offre/1', demande(ACHAT, { reference: 'VL-0001', message: 'Salaamaalekum Babacar.\n60 ginaar', lienWhatsApp: 'https://wa.me/221774836390' })], ['demande notée', '/offre/3', demande({ quoi: 'prevenir', offreId: 3 }, 'prevenu')],
];

type Service = Awaited<ReturnType<typeof servir>>;
// Une adresse par langue : le téléphone retient la langue pour chaque adresse.
let apercu: Awaited<ReturnType<typeof construireApercu>>, nav: Awaited<ReturnType<typeof ouvrirNavigateur>>, nu: Record<'fr' | 'wo', Service>, plein: typeof nu;
before(async () => {
  if (sauter) return;
  apercu = await construireApercu();
  const offres = { '/api/public/offres': OFFRES };
  const deux = async (accueil: Accueil) => { const r = { '/api/public/accueil': accueil, ...offres }; return { fr: await servir(r, apercu.dossier), wo: await servir(r, apercu.dossier) }; };
  [nav, nu, plein] = await Promise.all([ouvrirNavigateur(), deux(NU), deux(PLEIN)]);
});
after(async () => { for (const s of [nu, plein]) { s?.fr.fermer(); s?.wo.fermer(); } await nav?.fermer(); apercu?.enlever(); });

// Chaque fenêtre laissée ouverte garde de la mémoire : le dernier essai tournait avec quarante pages derrière lui, et finissait parfois trop tard.
const ouvertes: Onglet[] = [];
afterEach(async () => { await Promise.all(ouvertes.splice(0).map((o) => o.fermer())); });
const preparer = async (langue: 'fr' | 'wo', largeur: number, hauteur: number, calme = true): Promise<Onglet> => {
  const o = await nav.onglet(largeur, hauteur);
  ouvertes.push(o);
  // Sans animations, tout est à sa place d'arrivée tout de suite.
  if (calme) await o.cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `sessionStorage.setItem('vl-vu','1');localStorage.setItem('vl-langue','${langue}')` });
  return o;
};
const aller = async (o: Onglet, adresse: string, [, ou, state]: Ecran): Promise<void> => {
  await o.cmd('Page.navigate', { url: adresse + ou });
  // Tout le contenu est là quand le lien WhatsApp du menu connaît son numéro.
  const pret = `document.readyState==='complete'&&document.querySelector('nav.bas a[href^="https://wa.me"]')`;
  await o.jusqua(`location.pathname===${JSON.stringify(ou)}&&${pret}`);
  if (state) { await o.lire(`history.replaceState({usr:${JSON.stringify(state)},key:'x',idx:0},'');window.__ancienne=1`); await o.cmd('Page.reload'); await o.jusqua(`!window.__ancienne&&${pret}&&document.querySelector('dialog[open]')`); }
  // La poignée invisible du « vivant ou prêt à cuire » couvre tout exprès.
  await o.lire(`document.fonts.ready.then(()=>{const s=document.createElement('style');s.textContent='.duo input{pointer-events:none}';document.head.append(s)})`);
};
const controler = (o: Onglet) => o.lire<string[]>(`(${superpositions.toString()})()`);

const TAILLES = [[320, 640], [390, 844], [1280, 800]] as const;
/** L'accueil change le plus d'une largeur à l'autre : on regarde aussi une tablette, un petit ordinateur et un grand écran. */
const AUTRES = [[768, 1024], [1100, 700], [1920, 1080]] as const;
for (const langue of ['fr', 'wo'] as const) test(`rien ne se superpose, ${langue === 'fr' ? 'en français' : 'en wolof'}, à 320, 390 et 1280 px`, { skip: sauter }, async () => {
  const trouves = (await Promise.all(TAILLES.map(async ([l, h]) => {
    const o = await preparer(langue, l, h), r: string[] = [];
    for (const e of ECRANS) { await aller(o, nu[langue].adresse, e); r.push(...(await controler(o)).map((s) => `${e[0]}, ${l} px : ${s}`)); }
    // Avec les photos, le vocal, une fête et un avis.
    for (const e of [ECRANS[0]!, ECRANS[7]!]) { await aller(o, plein[langue].adresse, e); r.push(...(await controler(o)).map((s) => `${e[0]} avec photos, ${l} px : ${s}`)); }
    await o.fermer();
    return [...r, ...o.erreurs];
  }))).flat();
  assert.deepEqual(trouves, []);
});

test('une seule photo, ou le vocal seul : la page reste entière, sans cadre vide', { skip: sauter }, async () => {
  const SEULS = { photoUrl: { photoUrl: PLEIN.photoUrl }, photoTravailUrl: { photoTravailUrl: PLEIN.photoTravailUrl }, photoLivraisonUrl: { photoLivraisonUrl: PLEIN.photoLivraisonUrl }, vocal: { vocalUrl: PLEIN.vocalUrl, vocalTexteFr: PLEIN.vocalTexteFr, vocalTexteWo: PLEIN.vocalTexteWo } };
  const trouves = (await Promise.all(Object.entries(SEULS).map(async ([nom, seul]) => {
    const s = await servir({ '/api/public/accueil': { ...NU, ...seul }, '/api/public/offres': OFFRES }, apercu.dossier), r: string[] = [];
    try {
      for (const [l, h] of [[390, 844], [1280, 800]] as const) {
        const o = await preparer('fr', l, h);
        for (const e of [ECRANS[0]!, ECRANS[7]!]) {
          await aller(o, s.adresse, e); r.push(...(await controler(o)).map((x) => `${nom}, ${e[0]}, ${l} px : ${x}`));
          const vus = await o.lire<{ cadres: number; images: number; sons: number }>(`({cadres:[...document.querySelectorAll('.portrait,.autour')].filter(x=>!x.querySelector('img')).length,images:document.querySelectorAll('.portrait img,.autour img').length,sons:document.querySelectorAll('audio,.voix').length})`);
          assert.deepEqual(vus, { cadres: 0, images: nom === 'photoUrl' || (nom !== 'vocal' && e[0] === 'accueil') ? 1 : 0, sons: nom === 'vocal' ? 2 : 0 }, `${nom}, ${e[0]}`);
        }
      }
    } finally { s.fermer(); }
    return r;
  }))).flat();
  assert.deepEqual(trouves, []);
});

test('la photo de Babacar : à droite de sa phrase sur ordinateur, juste après son nom sur téléphone, avec le vocal à côté ou dessous', { skip: sauter }, async () => {
  const seule = { ...NU, photoUrl: PLEIN.photoUrl }, services = await Promise.all([seule, { ...seule, vocalUrl: PLEIN.vocalUrl, vocalTexteFr: PLEIN.vocalTexteFr, vocalTexteWo: PLEIN.vocalTexteWo }].map((a) => servir({ '/api/public/accueil': a, '/api/public/offres': OFFRES }, apercu.dossier)));
  try {
    const trouves = (await Promise.all(services.flatMap((s, i) => ([[320, 640], [390, 844], [820, 1100], [1280, 800], [1366, 768]] as const).map(async ([l, h]) => {
      const o = await preparer('fr', l, h), r: string[] = [];
      for (const [e, nom] of [[ECRANS[0]!, '.bab .nom'], [ECRANS[7]!, '.apropos h1']] as const) {
        await aller(o, s.adresse, e); r.push(...(await controler(o)).map((x) => `${e[0]}, ${l} px : ${x}`));
        type B = { g: number; d: number; h: number; b: number };
        const v = await o.lire<{ nom: B; photo: B; phrase: B; son: B | null; entre: string[]; filtre: string; menus: number }>(`(()=>{const q=s=>document.querySelector(s),b=e=>{if(!e)return null;const r=e.getBoundingClientRect();return{g:r.left,d:r.right,h:r.top+scrollY,b:r.bottom+scrollY}},p=q('.portrait'),n=b(q('${nom}')),f=b(p),s=getComputedStyle(p.firstChild),bas=q('nav.bas'),z=[...document.querySelectorAll('.etape,.qui,.voix,.heure,.question,main .btn')].filter(e=>{const x=b(e);return x.h>=n.b-1&&x.b<=f.h+1});
          return{nom:n,photo:f,phrase:b(q('.dit .qui,.parle p')),son:b(q('.voix')),entre:z.map(e=>e.className),filtre:s.filter+s.transform+s.mixBlendMode,menus:q('header').getBoundingClientRect().height+(bas.checkVisibility()?bas.getBoundingClientRect().height:0)}})()`);
        const dire = `${e[0]}, ${l} px, ${i ? 'avec' : 'sans'} vocal`, { photo: f, phrase: t, son } = v;
        assert.ok(Math.abs((f.d - f.g) / (f.b - f.h) - 4 / 5) < 0.01, `${dire} : la photo n’est plus au format 4:5`);
        assert.equal(v.filtre, 'nonenonenormal', `${dire} : la photo est modifiée`);
        assert.ok(f.b - f.h <= h - v.menus, `${dire} : la photo ne tient pas entre les menus`);
        assert.equal(Boolean(son), Boolean(i));
        if (l <= 760) { assert.deepEqual(v.entre, [], `${dire} : quelque chose sépare son nom et sa photo`); assert.ok(f.h >= v.nom.b && t.h >= f.b, `${dire} : nom, photo, phrase`); if (son) assert.ok(son.h >= f.b && son.h - f.b < 40, `${dire} : le vocal n’est pas juste en dessous`); }
        else if (l > 860 || nom === '.bab .nom') { assert.ok(f.g >= t.d, `${dire} : la photo n’est pas à droite`); if (son) assert.ok(son.d <= f.g && son.h < f.b && son.b > f.h, `${dire} : le vocal n’est pas à côté`); }
      }
      return [...r, ...o.erreurs];
    })))).flat();
    assert.deepEqual(trouves, []);
  } finally { services.forEach((s) => s.fermer()); }
});

test('l’accueil sur tablette, petit ordinateur et grand écran', { skip: sauter }, async () => {
  const trouves = (await Promise.all((['fr', 'wo'] as const).flatMap((langue) => AUTRES.map(async ([l, h]) => { const o = await preparer(langue, l, h); await aller(o, nu[langue].adresse, ECRANS[0]!); return (await controler(o)).map((s) => `${langue}, ${l} px : ${s}`); })))).flat();
  assert.deepEqual(trouves, []);
});

test('le contrôle voit bien une superposition', { skip: sauter }, async () => {
  const o = await preparer('wo', 320, 640);
  await aller(o, nu.wo.adresse, ECRANS[0]!);
  // Les trois défauts trouvés par Fallou le 28 décembre 2026, remis exprès.
  await o.lire(`(()=>{const s=document.createElement('style');s.textContent='.site .livre dl div{grid-template-columns:auto 1fr}.site .hero .scene{margin-top:-190px}.site .gros .troupe{bottom:-70px}';document.head.append(s)})()`);
  const vus = await controler(o);
  for (const attendu of [/Yeneen diiwaan yi.*Dañuy fay/, /ginaar a am tey/, /pattes coupées/]) assert.ok(vus.some((v) => attendu.test(v)), `${attendu} n’a pas été vu dans ${JSON.stringify(vus)}`);
});

test('la liste : toute la ligne ouvre la fiche, avec un bouton sur ordinateur et une flèche sur téléphone', { skip: sauter }, async () => {
  await Promise.all(TAILLES.map(async ([l, h]) => {
    const o = await preparer('fr', l, h);
    await aller(o, nu.fr.adresse, ECRANS[1]!);
    const lignes = await o.lire<{ href: string; partout: boolean; bouton: string | null; fleche: boolean }[]>(`[...document.querySelectorAll('a.ligne')].map(a=>{a.scrollIntoView({block:'center',behavior:'instant'});const b=a.getBoundingClientRect(),v=s=>{const e=a.querySelector(s);return e&&e.checkVisibility()?e:null};
      let partout=true;for(let x=b.left+2;x<b.right;x+=9)for(const y of [b.top+2,(b.top+b.bottom)/2,b.bottom-2])if(document.elementFromPoint(x,y)?.closest('a')!==a)partout=false;return{href:a.getAttribute('href'),partout,bouton:v('.btn')?.textContent??null,fleche:!!v('.fleche')}})`);
    assert.equal(lignes.length, OFFRES.length);
    assert.ok(lignes.every((x) => x.partout), `${l} px : un endroit de la ligne ne répond pas`);
    const tel = l < 760, de = (id: number) => lignes.find((x) => x.href === `/offre/${id}`)!;
    assert.deepEqual([de(1).bouton, de(4).bouton, de(5).bouton, de(3).bouton], tel ? [null, null, null, null] : ['Commander', 'Réserver', null, null]);
    assert.equal(de(1).fleche, tel);
  }));
});

test('le message se remplit à chaque choix, mot pour mot, sans déplacer un champ ni parler tout seul', { skip: sauter }, async () => {
  await Promise.all(([['fr', 390, 844], ['wo', 1280, 800]] as const).map(async ([langue, l, h]) => {
    const o = await preparer(langue, l, h), wo = langue === 'wo';
    await aller(o, nu[langue].adresse, ECRANS.find((e) => e[0] === 'commande')!);
    const message = () => o.lire<string>(`document.querySelector('.lettre .bulle').textContent`), bouton = () => o.lire<number>(`(()=>{const b=document.querySelector('.envoyer'),c=b.closest('.corps');return Math.round(b.getBoundingClientRect().top+c.scrollTop)})()`);
    const ecrire = (nom: string, valeur: string) => o.lire(`(()=>{const c=document.querySelector('form [name=${nom}]');Object.getOwnPropertyDescriptor(c.constructor.prototype,'value').set.call(c,${JSON.stringify(valeur)});c.dispatchEvent(new Event(c.tagName==='SELECT'?'change':'input',{bubbles:true}))})()`);
    const vide = await message(), depart = await bouton();
    assert.match(vide, wo ? /Tur : bindal fii \(ngir kër gi\)/ : /Nom : à remplir \(pour la maison\)/);
    assert.doesNotMatch(vide, /gratuite|payante|amul fay|dañuy fay/, 'aucun prix de livraison avant de connaître le lieu');
    await ecrire('nom', '  Awa Ndiaye '); await ecrire('telephone', '77 000 11 22'); await ecrire('genre', 'RESTAURANT'); await o.attendre(80);
    assert.equal(await bouton(), depart, 'le bouton a bougé pendant la frappe');
    await ecrire('lieu', 'Thiès, centre'); await ecrire('date', '2099-01-10'); await o.attendre(80);
    const attendu = messageClient({ reference: '#', quantite: 60, type: wo ? 'Ginaaru yàpp' : 'Poulet de chair', pretACuire: true, zone: 'Keur Massar', arrivage: null, occasion: null, poids: '1,5 à 1,8 kg', libre: false, nom: 'Awa Ndiaye', telephone: '+221770001122', genre: wo ? 'Restoraa' : 'Restaurant', lieu: 'Thiès, centre', region: 'AUTRE_REGION', date: '2099-01-10', avance: true }, langue);
    assert.equal((await message()).trimEnd(), attendu.replace('#', wo ? 'dina feeñ su nga yónnee' : 'numéro donné à l’envoi'));
    assert.equal(await o.lire(`Boolean(document.querySelector('.lettre').closest('[aria-live],[role=status],[role=alert]')||document.querySelector('.lettre [aria-live],.lettre [role=status],.lettre [role=alert]'))`), false, 'le lecteur d’écran relirait le message à chaque lettre');
    // Sur téléphone il vient après le bouton ; sur ordinateur, à côté du formulaire.
    assert.ok(await o.lire(l < 760 ? `document.querySelector('.lettre').getBoundingClientRect().top>document.querySelector('.envoyer').getBoundingClientRect().bottom` : `document.querySelector('.lettre').getBoundingClientRect().left>document.querySelector('form').getBoundingClientRect().right`));
  }));
});

test('la fiche sur téléphone : la barre « Commander » vient après un choix, ne cache rien, et laisse la place au vrai bouton', { skip: sauter }, async () => {
  await Promise.all(([['fr', 320, 640], ['fr', 390, 844], ['wo', 320, 640], ['wo', 390, 844]] as const).map(async ([langue, l, h]) => {
    const o = await preparer(langue, l, h), wo = langue === 'wo', { adresse } = nu[langue];
    const barre = () => o.lire<string | null>(`document.querySelector('.barre-c')?.textContent??null`), toucher = (q: string) => o.lire(`document.querySelector(${JSON.stringify(q)}).click()`);
    await aller(o, adresse, ECRANS[2]!);
    assert.equal(await barre(), null, 'rien avant un choix');
    await toucher('.choix button:last-child'); await o.attendre(80);
    assert.equal(await barre(), wo ? 'Komaande 1 ginaar' : 'Commander 1 poulet');
    await toucher('.pas-q button:last-child'); await o.attendre(80); assert.equal(await barre(), wo ? 'Komaande 2 ginaar' : 'Commander 2 poulets');
    await toucher('.vite button:nth-child(5)'); await o.attendre(900);
    assert.equal(await barre(), wo ? 'Komaande 50 ginaar' : 'Commander 50 poulets');
    // Ce que le client vient de toucher, et la phrase sur la moitié à verser, restent visibles.
    assert.ok(await o.lire(`document.querySelector('.avance').getBoundingClientRect().bottom<=document.querySelector('.barre-c').getBoundingClientRect().top`), 'la barre cache le nombre');
    // Chaque information peut se lire au-dessus de la barre et du menu.
    const caches = await o.lire<string[]>(`(async()=>{const r=[];for(const e of document.querySelectorAll('.fiche .d h1,.fiche .d p,.fiche .d dt,.fiche .d dd,.fiche .d button,.fiche .d input,footer a')){e.scrollIntoView({block:'nearest',behavior:'instant'});await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);const b=e.getBoundingClientRect(),t=document.elementFromPoint(b.x+Math.min(b.width/2,20),b.bottom-3);if(!t||!(e.contains(t)||t.contains(e)))r.push(e.textContent.slice(0,30)+' < '+t?.className)}return r})()`);
    assert.deepEqual(caches, []);
    await o.lire(`document.querySelector('.agir .btn').scrollIntoView({block:'center',behavior:'instant'})`); await o.attendre(80);
    assert.equal(await barre(), null, 'le vrai bouton est visible');
    await o.lire('scrollTo({top:0,behavior:"instant"})'); await o.attendre(80);
    assert.ok(await barre(), 'elle revient plus haut');
    await toucher('.barre-c button'); await o.jusqua(`document.querySelector('dialog[open] .choisi')`);
    assert.match(await o.lire<string>(`document.querySelector('.choisi').textContent`), /50/);
    // Un arrivage se réserve ; une offre épuisée n'a pas de barre.
    await aller(o, adresse, ECRANS[5]!); await toucher('.pas-q button:last-child'); await o.attendre(80);
    assert.equal(await barre(), wo ? 'Reserwe 2 ginaar' : 'Réserver 2 poulets');
  }));
});

test('« C’est pour quelle occasion ? » : un nombre de départ, la troupe qui suit, puis la liste jusqu’à 49 et « Votre demande » à partir de 50', { skip: sauter }, async () => {
  await Promise.all(TAILLES.map(async ([l, h]) => {
    const o = await preparer('fr', l, h), { adresse } = nu.fr, toucher = (q: string) => o.lire(`document.querySelector(${JSON.stringify(q)}).click()`);
    const occasion = (i: number) => toucher(`.occasions button:nth-child(${i})`), etat = async () => { await o.attendre(80); return o.lire<unknown[]>(`[document.querySelector('#occ-n').value,document.querySelectorAll('.troupe .venu').length,document.querySelector('.gros .btn').textContent,document.querySelector('.occasions [aria-pressed=true]')?.textContent??null]`); };
    await aller(o, adresse, ECRANS[0]!);
    assert.deepEqual(await etat(), ['10', 6, 'Choisir 10 poulets', null]);
    // Aucune occasion n'est cachée sur le côté.
    assert.ok(await o.lire(`[...document.querySelectorAll('.occasions button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height>=48})`), `${l} px : une occasion dépasse`);
    await occasion(1); assert.deepEqual(await etat(), ['2', 2, 'Choisir 2 poulets', 'Un repas en famille']);
    await toucher('.gros .pas-q button:first-child'); assert.deepEqual(await etat(), ['1', 1, 'Choisir 1 poulet', 'Un repas en famille']);
    await occasion(4); assert.deepEqual(await etat(), ['100', 9, 'Demander 100 poulets', 'Un mariage']);
    await occasion(4); assert.deepEqual(await etat(), ['100', 9, 'Demander 100 poulets', null], 'retouchée, elle s’enlève et le nombre reste');
    // À partir de 50, de dix en dix ; en dessous, un par un.
    await occasion(3); await toucher('.gros .pas-q button:last-child'); assert.equal((await etat())[0], '60'); await toucher('.gros .pas-q button:first-child'); assert.equal((await etat())[0], '50'); await toucher('.gros .pas-q button:first-child'); assert.equal((await etat())[2], 'Choisir 49 poulets');
    await occasion(4); await toucher('.gros .btn'); await o.jusqua(`document.querySelector('dialog[open] .occasion')`);
    const message = () => o.lire<string>(`document.querySelector('.lettre .bulle').textContent`);
    assert.match(await message(), /100 poulets, vivants\nType : conseillez-moi\nOccasion : mariage\n/);
    await toucher('.occasion button'); await o.attendre(80); assert.doesNotMatch(await message(), /Occasion/);
    // Le nombre et l'occasion suivent le client jusqu'au formulaire.
    await o.lire('history.back()'); await o.jusqua(`!document.querySelector('dialog[open]')`);
    await occasion(2); await toucher('.gros .btn'); await o.jusqua(`location.pathname==='/poulets'&&document.querySelector('a.ligne')`);
    assert.deepEqual(await o.lire(`[document.querySelectorAll('.filtres select')[1].value,document.querySelectorAll('a.ligne').length]`), ['10', 4]);
    await toucher('a.ligne'); await o.jusqua(`document.querySelector('.fiche .pas-q input')`);
    assert.equal(await o.lire(`document.querySelector('.pas-q input').value`), '10');
    await toucher('.agir .btn'); await o.jusqua(`document.querySelector('dialog[open] .occasion')`);
    assert.match(await message(), /10 × Poulet de chair, vivants\nPoids : 1,5 à 1,8 kg\nOccasion : anniversaire\n/);
    // Ouverte directement, la fiche commence à un seul poulet.
    await aller(o, adresse, ECRANS[2]!); assert.equal(await o.lire(`document.querySelector('.pas-q input').value`), '1');
    assert.deepEqual(o.erreurs, []);
  }));
});

test('« Votre demande » : 1, 2, 49, 50 et 300 poulets, avec et sans stock', { skip: sauter }, async () => {
  const sans = await servir({ '/api/public/accueil': { ...NU, disponibles: 0 }, '/api/public/offres': [] }, apercu.dossier);
  try {
    await Promise.all(TAILLES.flatMap(([l, h]) => [sans, nu.fr].map(async (s) => {
      const o = await preparer('fr', l, h), dire = `${l} px, ${s === sans ? 'sans' : 'avec'} stock`, toucher = (q: string) => o.lire(`document.querySelector(${JSON.stringify(q)}).click()`);
      await aller(o, s.adresse, ECRANS[0]!);
      assert.equal(await o.lire(`document.querySelector('.dispo .btn').textContent`), 'Commander des poulets', dire);
      await toucher('.dispo .btn');
      if (s !== sans) {
        // Avec des poulets : la liste, puis la fiche et « Faire une demande ».
        await o.jusqua(`location.pathname==='/poulets'&&document.querySelector('a.ligne')`);
        await aller(o, s.adresse, ECRANS[2]!);
        assert.match((await o.lire<string>(`document.querySelector('.fiche .plus').textContent`)).replace(/\s/g, ' '), /Il vous en faut plus de 1 250 \? Faire une demande/);
        await toucher('.fiche .plus .link');
      }
      await o.jusqua(`document.querySelector('dialog[open] #f-q')`);
      const voir = () => o.lire<Record<string, unknown>>(`(()=>{const q=s=>document.querySelector('dialog[open] '+s);return{titre:q('.ft h2').textContent,n:q('#f-q').value,vide:q('.recap')?.textContent??null,reunir:Boolean(q('.reunir')),avance:Boolean(q('.moitie')),types:q('.types')?.children.length??0,choix:q('.choix').children.length,vite:[...q('.vite').children].map(b=>b.textContent).join()}})()`);
      const depart = await voir();
      assert.deepEqual([depart.titre, depart.n, depart.vide, depart.types, depart.choix, depart.vite], ['Votre demande', s === sans ? '2' : '1260', s === sans ? 'Pas de stock affiché en ce moment. Envoyez votre demande, Babacar vous dira ce qu’il peut trouver.' : null, 3, 2, '1,2,5,10,20'], dire);
      for (const n of [1, 2, 49, 50, 300, 4000]) {
        await o.lire(`(()=>{const c=document.querySelector('#f-q');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(c,'${n}');c.dispatchEvent(new Event('input',{bubbles:true}));c.dispatchEvent(new Event('focusout',{bubbles:true}))})()`); await o.attendre(60);
        const v = await voir();
        assert.deepEqual([v.n, v.reunir, v.avance], [String(n), n >= 50, n >= 50], `${dire}, ${n} poulets`);
        assert.match(await o.lire<string>(`document.querySelector('.lettre .bulle').textContent`), new RegExp(`Produit : ${n} ${s === sans ? (n > 1 ? 'poulets' : 'poulet') : '× Poulet de chair'}, vivant${n > 1 ? 's' : ''}\n`));
        if (n === 2 || n === 300) assert.deepEqual(await controler(o), [], `${dire}, ${n} poulets`);
      }
      // Les raccourcis, en un seul appui, assez grands pour le doigt.
      for (const [i, n] of [1, 2, 5, 10, 20].entries()) { await toucher(`dialog[open] .vite button:nth-child(${i + 1})`); await o.attendre(40); assert.equal((await voir()).n, String(n)); }
      assert.ok(await o.lire(`[...document.querySelectorAll('dialog[open] .vite button')].every(b=>{const r=b.getBoundingClientRect();return r.height>=44&&r.width>=44&&r.left>=0&&r.right<=innerWidth})`), dire);
      if (s === sans) {
        // Sans stock, l'occasion et la liste mènent aussi à « Votre demande », même pour 2 poulets.
        await o.lire('history.back()'); await o.jusqua(`!document.querySelector('dialog[open]')`);
        await toucher('.occasions button:nth-child(1)'); await o.attendre(60);
        assert.equal(await o.lire(`document.querySelector('.gros .btn').textContent`), 'Demander 2 poulets');
        await toucher('.gros .btn'); await o.jusqua(`document.querySelector('dialog[open] .occasion')`); assert.equal((await voir()).n, '2');
        await aller(o, s.adresse, ECRANS[1]!); await toucher('.vide .btn'); await o.jusqua(`document.querySelector('dialog[open] #f-q')`); assert.equal((await voir()).n, '2');
      }
      assert.deepEqual(o.erreurs, []);
      await o.fermer();
    })));
  } finally { sans.fermer(); }
});

test('« Vous aviez commencé » s’en va dès qu’on change le nombre : le trait orange suit le bouton qui remonte', { skip: sauter }, async () => {
  const sans = await servir({ '/api/public/accueil': { ...NU, disponibles: 0 }, '/api/public/offres': [] }, apercu.dossier);
  try {
    // L'un après l'autre : les fenêtres partagent la mémoire du téléphone.
    for (const [l, h] of TAILLES) {
      const o = await preparer('fr', l, h), dire = `${l} px`;
      const ouvrir = async () => { await aller(o, sans.adresse, ECRANS[0]!); await o.lire(`document.querySelector('.dispo .btn').click()`); await o.jusqua(`document.querySelector('dialog[open] #f-q')`); };
      const choisir = (n: number) => o.lire(`document.querySelector('dialog[open] .vite button:nth-child(${n})').click()`);
      const image = `new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`;
      const mesurer = () => o.lire<{ ecart: number; bouton: number }>(`${image}.then(()=>{const t=document.querySelector('dialog .fil .a'),p=t.getPointAtLength(t.getTotalLength()).matrixTransform(t.getScreenCTM()),b=document.querySelector('dialog .envoyer').getBoundingClientRect(),y=b.top+b.height/2;return{ecart:Math.abs(p.y-y),bouton:y}})`);
      await ouvrir(); await choisir(3); await o.attendre(60);
      await ouvrir(); await o.jusqua(`document.querySelector('dialog .deja')`);
      const avant = await mesurer(); assert.ok(avant.ecart < 2, dire);
      await choisir(1); await o.jusqua(`!document.querySelector('dialog .deja')`);
      const apres = await mesurer();
      assert.ok(avant.bouton - apres.bouton > 50, `${dire} : le bouton remonte`); assert.ok(apres.ecart < 2, `${dire} : le trait finit à ${Math.round(apres.ecart)} px du bouton`);
      assert.deepEqual(await controler(o), [], dire);
      await o.lire('localStorage.clear()'); await o.fermer();
    }
  } finally { sans.fermer(); }
});

test('la photo et le vocal livrés avec le site : la plus légère sur téléphone, le son se lit, rien ne se superpose', { skip: sauter }, async () => {
  const s = await servir({ '/api/public/accueil': { ...NU, photoUrl: DEFAUT.photoUrl, visageUrl: DEFAUT.visageUrl, vocalUrl: DEFAUT.vocalUrl, vocalTexteFr: DEFAUT.vocalTexteFr }, '/api/public/offres': OFFRES }, apercu.dossier);
  try {
    const trouves: string[] = [];
    // Une langue après l'autre : douze fenêtres à la fois, c'est trop pour un petit PC.
    for (const langue of ['fr', 'wo'] as const) trouves.push(...(await Promise.all([...TAILLES, ...AUTRES].map(async ([l, h]) => {
      const o = await preparer(langue, l, h), r: string[] = [];
      for (const e of [ECRANS[0]!, ECRANS[7]!]) {
        await aller(o, s.adresse, e); r.push(...(await controler(o)).map((x) => `${langue}, ${e[0]}, ${l} px : ${x}`));
        await o.lire(`document.querySelector('.portrait').scrollIntoView({behavior:'instant'})`);
        await o.jusqua(`[...document.querySelectorAll('.portrait img,.mots img')].every(i=>i.complete&&i.naturalWidth)`);
        const v = await o.lire<{ photo: string; visage: string; petit: [number, number]; cadres: number; dit: string }>(`({photo:document.querySelector('.portrait img').currentSrc,visage:document.querySelector('.mots img').currentSrc,petit:[document.querySelector('.mots img').clientWidth,document.querySelector('.mots img').clientHeight],cadres:document.querySelectorAll('.autour').length,dit:document.querySelector('.mots').textContent})`);
        assert.match(v.photo, l <= 390 ? /babacar-480\.webp$/ : /babacar-(480|760)\.webp$/); assert.match(v.visage, /babacar-visage\.webp$/);
        assert.deepEqual([v.petit, v.cadres], [[56, 56], 0]); assert.ok(v.dit.includes('Babacar Jean Ndiaye') && v.dit.endsWith('En français'));
      }
      await o.fermer();
      return [...r, ...o.erreurs];
    }))).flat());
    assert.deepEqual(trouves, []);
    // Le bouton lance vraiment le son : rien n'est téléchargé avant, et il dure moins d'une minute.
    const o = await preparer('fr', 390, 844);
    await aller(o, s.adresse, ECRANS[0]!);
    assert.equal(await o.lire(`document.querySelector('.voix audio').readyState`), 0);
    await o.lire(`document.querySelector('.voix button').click()`);
    await o.jusqua(`document.querySelector('.voix audio').currentTime>0.1&&document.querySelector('.voix button.joue')`);
    const duree = await o.lire<number>(`document.querySelector('.voix audio').duration`);
    assert.ok(duree > 1 && duree <= 60, `le vocal dure ${duree} s`);
  } finally { s.fermer(); }
});

test('la fiche : la troupe suit le nombre, jamais plus de douze poulets, aucun n’est coupé', { skip: sauter }, async () => {
  await Promise.all(TAILLES.map(async ([l, h]) => {
    const o = await preparer('fr', l, h), dessines = () => o.lire<number>(`document.querySelectorAll('.champ .venu').length`);
    const ecrire = async (n: number) => { await o.lire(`(()=>{const c=document.querySelector('#q');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(c,'${n}');c.dispatchEvent(new Event('input',{bubbles:true}))})()`); await o.attendre(80); };
    await aller(o, nu.fr.adresse, ECRANS[2]!);
    const plus = `document.querySelector('.champ .pas-q button:last-child').click()`, vus = [await dessines()], haut = await o.lire<number>(`document.querySelector('.vite').getBoundingClientRect().top+scrollY`);
    for (let i = 0; i < 5; i++) { await o.lire(plus); await o.attendre(40); vus.push(await dessines()); }
    assert.deepEqual(vus, [1, 2, 3, 4, 5, 5], 'un poulet de plus à chaque appui, jusqu’à cinq');
    for (const [n, attendu] of [[10, 6], [50, 8], [300, 12], [1250, 12]] as const) { await ecrire(n); assert.equal(await dessines(), attendu, `${n} poulets`); }
    assert.equal(await o.lire(`document.querySelector('#q').value`), '1250');
    assert.deepEqual(await controler(o), []);
    assert.equal(await o.lire(`document.querySelector('.vite').getBoundingClientRect().top+scrollY`), haut, 'les boutons ne bougent pas');
    assert.ok(await o.lire(`document.querySelector('#q').scrollWidth<=document.querySelector('#q').clientWidth`), 'le nombre est coupé');
  }));
});

test('« Où êtes-vous ? » : un trait part de Dakar, « Gratuite » ou « Payante » s’affiche en entier, même sans la vraie carte', { skip: sauter }, async () => {
  const regions = JSON.parse(readFileSync('site/public/images/regions-senegal.json', 'utf8')) as { n: string }[];
  await Promise.all(TAILLES.map(async ([l, h]) => {
    // Pas d'internet ici : c'est la carte dessinée qui répond.
    const o = await preparer('fr', l, h);
    await aller(o, nu.fr.adresse, ECRANS[0]!);
    await o.lire(`document.querySelector('.geo').scrollIntoView({block:'center',behavior:'instant'})`); await o.jusqua(`document.querySelector('.ou select')`);
    assert.equal(await o.lire(`document.querySelector('.trajet').textContent`), '', 'rien avant un choix');
    assert.deepEqual(await o.lire(`[...document.querySelectorAll('.ou option')].slice(1).map(x=>x.value).sort()`), regions.map((r) => r.n).sort());
    for (const { n } of regions) {
      await o.lire(`(()=>{const s=document.querySelector('.ou select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(s,${JSON.stringify(n)});s.dispatchEvent(new Event('change',{bubbles:true}))})()`); await o.attendre(60);
      const vu = await o.lire<{ mot: string; traits: string[]; entier: boolean }>(`(()=>{const p=document.querySelector('.trajet p'),b=p.getBoundingClientRect();return{mot:p.textContent,traits:[...document.querySelectorAll('.trajet path')].map(x=>x.getAttribute('d')),entier:b.left>=0&&b.right<=innerWidth}})()`);
      assert.equal(vu.mot, `${n} ${n === 'Dakar' ? 'Gratuite' : 'Payante'}`);
      assert.equal(vu.traits.length, n === 'Dakar' ? 0 : 2); assert.ok(vu.traits.every((d) => /^M[\d.]+ [\d.]+Q/.test(d)), `${n} : trait ${vu.traits[0]}`);
      assert.ok(vu.entier, `${l} px, ${n} : la réponse est coupée`);
      // Aucun prix, aucun délai.
      assert.doesNotMatch(vu.mot, /\d|F CFA|jour|heure/);
    }
    assert.deepEqual(await controler(o), []);
    assert.deepEqual(o.erreurs, []);
  }));
});

test('les quatre moments du ciel : rien ne se superpose, et la nuit tout se lit en clair', { skip: sauter }, async () => {
  const trouves = (await Promise.all(([['fr', 390, 844], ['wo', 320, 640], ['fr', 1280, 800], ['wo', 1280, 800]] as const).map(async ([langue, l, h]) => {
    const o = await preparer(langue, l, h), r: string[] = [];
    for (const c of CIELS) {
      await aller(o, nu[langue].adresse, ['ciel', '/']); await o.cmd('Page.navigate', { url: `${nu[langue].adresse}/?ciel=${c}` });
      await o.jusqua(`location.search&&document.querySelector('.ciel-${c} .compteur')&&document.querySelector('nav.bas a[href^="https://wa.me"]')`);
      await o.lire(`document.fonts.ready.then(()=>{const s=document.createElement('style');s.textContent='.duo input{pointer-events:none}';document.head.append(s)})`);
      assert.deepEqual(await o.lire(`[getComputedStyle(document.querySelector('header')).color,getComputedStyle(document.querySelector('.hero h1')).color,document.querySelectorAll('.souffle').length>0,document.querySelectorAll('.marche').length>0]`),
        c === 'nuit' ? ['rgb(255, 255, 255)', 'rgb(255, 246, 220)', true, false] : ['rgb(7, 40, 28)', 'rgb(7, 40, 28)', false, true], c);
      r.push(...(await controler(o)).map((s) => `${c}, ${langue}, ${l} px : ${s}`));
    }
    return [...r, ...o.erreurs];
  }))).flat();
  assert.deepEqual(trouves, []);
});

test('le site construit pour la mise en ligne suit la vraie heure de Dakar et ignore « ?ciel= »', { skip: sauter }, async () => {
  const s = await servir({ '/api/public/accueil': NU, '/api/public/offres': OFFRES });
  try {
    const o = await preparer('fr', 390, 844), vrai = cielDe(new Date());
    await o.cmd('Page.navigate', { url: `${s.adresse}/?ciel=${CIELS.find((c) => c !== vrai)}` }); await o.jusqua(`document.querySelector('.hero')`);
    assert.match(await o.lire<string>(`document.querySelector('.hero').className`), new RegExp(`ciel-(${vrai}|${cielDe(new Date())})\\b`));
  } finally { s.fermer(); }
});

test('« Vivant ou prêt à cuire » : chaque texte se lit sur chaque couleur, partout où va le curseur', { skip: sauter }, async () => {
  // 6, 10, 14… 94 : du premier au dernier point du curseur.
  const places = Array.from({ length: 23 }, (_, i) => 6 + i * 4);
  const trouves = await Promise.all((['fr', 'wo'] as const).flatMap((langue) => TAILLES.map(async ([l, h]) => {
    const o = await preparer(langue, l, h);
    await aller(o, nu[langue].adresse, ECRANS[0]!);
    const { mal, mesures } = await malLus(o, places);
    assert.ok(mesures >= 90, `${langue}, ${l} px : seulement ${mesures} textes mesurés`);
    return mal.map((m) => `${langue}, ${l} px : ${m}`);
  })));
  assert.deepEqual(trouves.flat(), []);
});

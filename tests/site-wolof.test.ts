import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createElement as e, type ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { createServer, type ViteDevServer } from 'vite';
import { surLeSite } from '../partage/babacar.ts';
import { FETES } from '../partage/fetes.ts';
import { jourDakar, messageClient, plusJours, type Demande } from '../partage/metier.ts';
import { manques, QUESTIONS } from '../partage/legal.ts';
import type { Accueil, OffrePublique } from '../partage/modeles.ts';
import { MOYENS, nomOccasion, TEXTES } from '../partage/textes.ts';

// Chaque page et chaque fenêtre du site est dessinée en wolof, puis tout ce qu'un client peut lire ou entendre est contrôlé.
const poulet = (id: number, plus: Partial<OffrePublique> = {}): OffrePublique => ({ id, typeId: 1, nomFr: 'Poulet de chair', nomWo: 'Ginaaru yàpp', zone: 'Keur Massar', poids: '1,5 à 1,8 kg', stock: 420, stockReference: 600,
  photoUrl: null, photoIllustration: false, ageSemaines: null, sexe: null, disponibleLe: null, stockVerifieLe: new Date().toISOString(), ...plus });
const OFFRES = [poulet(1), poulet(2, { zone: 'Rufisque', stock: 20, photoUrl: 'https://res.cloudinary.com/x.jpg', photoIllustration: true, stockVerifieLe: '2026-03-02T10:00:00Z' }),
  poulet(3, { typeId: 2, stock: 0, stockVerifieLe: new Date(Date.now() - 86_400_000).toISOString() }), poulet(4, { disponibleLe: '2027-01-10', zone: 'Rufisque' }), poulet(5, { disponibleLe: '2027-01-12', zone: 'Rufisque', stock: 0 })];
const PLEIN: Accueil = { disponibles: 440, whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: ['ESPECES', 'WAVE', 'ORANGE_MONEY', 'MIXX', 'CARTE', 'CHEQUE'], types: [{ id: 1, nomFr: 'Poulet de chair', nomWo: 'Ginaaru yàpp', descriptionFr: null, descriptionWo: null, photoUrl: null, rare: false }, { id: 2, nomFr: 'Poulet du pays', nomWo: 'Ginaaru réew mi', descriptionFr: null, descriptionWo: null, photoUrl: null, rare: false }],
  fete: { code: 'AUTRE', nomFr: 'Un mariage à préparer', nomWo: 'Céet gi jege na', texteFr: 'Réservez dès maintenant.', texteWo: 'Reserweel léegi.', jour: null, confirmee: false }, vocalUrl: '/vocal.mp3', vocalTexteFr: 'Bonjour, c’est Babacar.', vocalTexteWo: 'Salaamaalekum, Babacar laa.', experience: 6, photoUrl: '/babacar.jpg', visageUrl: '/visage.jpg', photoTravailUrl: '/travail.jpg', photoLivraisonUrl: '/livraison.jpg',
  avis: [{ id: 1, texte: 'Ginaar yu neex.', genre: 'RESTAURANT', zone: 'Rufisque', nom: 'Awa' }] };
const VIDE: Accueil = { ...PLEIN, disponibles: 0, fete: null, vocalUrl: null, vocalTexteFr: null, vocalTexteWo: null, experience: null, photoUrl: null, visageUrl: null, photoTravailUrl: null, photoLivraisonUrl: null, avis: [], moyensPaiement: [] };
const COMPLET = { accueil: PLEIN, offres: OFFRES };
// Le même poulet, la même zone : quatre poids, un éleveur de plus pour le premier, et un lot sans poids.
const LOTS = [poulet(1, { ageSemaines: 7, sexe: 'COQ' }), poulet(6, { stock: 30, ageSemaines: 8, sexe: 'COQ' }), poulet(7, { poids: '2,5 kg', stock: 25, ageSemaines: 1, sexe: 'POULE' }), poulet(8, { poids: '1 à 1,2 kg', stock: 0 }), poulet(9, { poids: null, stock: 12 }), poulet(10, { poids: '1,5 à 1,8 kg', stock: 9, sexe: 'POULE' })];
const PESES = { accueil: PLEIN, offres: LOTS }, SANS_POIDS = { accueil: PLEIN, offres: [poulet(1, { poids: null })] };
const MESSAGE = (langue: 'fr' | 'wo', plus: Partial<Demande> = {}): string => messageClient({ reference: 'VL-0001', quantite: 60, type: langue === 'wo' ? 'Ginaaru yàpp' : 'Poulet de chair', pretACuire: true, zone: 'Keur Massar', arrivage: null, occasion: null, poids: null, libre: false, nom: 'Awa', telephone: '+221770001122',
  genre: TEXTES.quis[langue === 'wo' ? 1 : 0][1], lieu: 'Pikine', region: 'DAKAR', date: '2027-01-10', avance: true, ...plus }, langue);
// Pendant la commande, le message s'affiche ligne par ligne, avec des trous : on accepte ses lignes, ses étiquettes et ses morceaux, tels que `messageClient` les écrit en wolof.
const MORCEAUX = [MESSAGE('wo'), MESSAGE('wo', { pretACuire: false, arrivage: '2027-01-10', type: null, quantite: 200 }), MESSAGE('wo', { libre: true, type: null, date: null, occasion: nomOccasion('MARIAGE', 'wo') })].flatMap((m) => m.split('\n')).flatMap((l) => { const [etiquette, ...suite] = l.split(' : '); return [l, `${etiquette} :`, ...suite.flatMap((s) => s.split(', '))]; }).filter((s) => s.trim());

// Les noms propres et ce que Babacar ou un client a écrit : les mêmes dans les deux langues.
const PERMIS = new Set(['volaille link', 'babacar', 'whatsapp', 'whatsapp :', 'dakar', 'français', 'wolof', 'keur massar', 'rufisque', 'ginaaru yàpp', 'ginaaru réew mi', 'ginaari yàpp', 'céet gi jege na', 'reserweel léegi.', 'ginaar yu neex.', '« ginaar yu neex. »', ...FETES.flatMap((f) => [...f.titre[1], f.texte[1]]).map((s) => s.replace(/\s+/g, ' ').toLowerCase()), 'salaamaalekum, babacar laa.', 'awa', 'wave', 'orange money', 'mixx by yas', 'admin', 'fallou mbacké ndiaye', 'vl-0001', MESSAGE('wo').replace(/\s+/g, ' ').toLowerCase(), ...MORCEAUX.map((s) => s.toLowerCase()), ...TEXTES.quis[1].map((q) => `(${q.toLowerCase()})`)]);
const aplatir = (v: unknown): string[] => (typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(aplatir) : []);
const net = (s: string): string => s.replaceAll('\u2060', '').replace(/\s+/g, ' ').trim().toLowerCase();
const MODELES = [...Object.values(TEXTES).flatMap((v) => aplatir(v[1])), ...Object.values(MOYENS).map((m) => m[1])]
  .map((s) => new RegExp(`^${net(s).replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\w+\}/g, '(.+?)')}$`, 'u'));

const connus = new Map<string, boolean>();
/** Vrai si le texte est écrit dans nos textes wolof, ou fait seulement de morceaux qui le sont. */
function enWolof(texte: string): boolean {
  const s = net(texte);
  let oui = connus.get(s);
  if (oui === undefined) connus.set(s, oui = chercher(s));
  return oui;
}
function chercher(s: string): boolean {
  if (!/\p{L}/u.test(s) || PERMIS.has(s) || /^[\d,. –]+ kg$/.test(s) || /^\d+h\d\d$/.test(s)) return true;
  if (s.startsWith('© ')) return PERMIS.has(s.replace(/^© \d{4} /, ''));
  // « 10 samwiyee », « 200 ginaar », « Lu tollook 50 »
  const sansNombre = s.replace(/^\d+ | \d+$/g, '');
  if (sansNombre !== s && enWolof(sansNombre)) return true;
  for (const m of MODELES) { const r = m.exec(s); if (r && r.slice(1).every(enWolof)) return true; }
  for (const entre of [' × ', '. ', ', ', ' – ', ' | ', ' : ', ': ', ' wala ']) {
    // Le point ou les deux points peuvent appartenir à la phrase qu'ils terminent.
    for (let i = s.indexOf(entre); i > 0; i = s.indexOf(entre, i + 1)) if ((enWolof(s.slice(0, i)) || enWolof(s.slice(0, i) + entre.trimEnd())) && enWolof(s.slice(i + entre.length))) return true;
  }
  return false;
}
const decoder = (s: string): string => s.replace(/&#x27;/g, '’').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
/** Tout ce qui se lit ou s'entend : les textes, les étiquettes, les images, les exemples, et les messages préparés pour WhatsApp. */
function lisible(html: string): string[] {
  const attributs = [...html.matchAll(/ (?:aria-label|alt|placeholder|title)="([^"]*)"/g)].map((m) => m[1]!);
  const messages = [...html.matchAll(/href="https:\/\/wa\.me\/\d+\?text=([^"]*)"/g)].map((m) => decodeURIComponent(m[1]!));
  // Le texte des pages légales est en français pour tous, et la page le dit en wolof (voir docs/decisions.md). Les quartiers proposés pendant la frappe sont des noms propres.
  // Le nom du site en très grand, écrit lettre par lettre, n'est qu'un dessin.
  const textes = html.replace(/<p class="mot".*?<\/p>/gs, '').replace(/<article lang="fr">.*?<\/article>/gs, '').replace(/<datalist.*?<\/datalist>/gs, '').replace(/<!--.*?-->/g, '').split(/<[^>]*>/);
  return [...attributs, ...messages, ...textes].map(decoder).filter((s) => s.trim());
}

let vite: ViteDevServer, dessiner: (langue: 'fr' | 'wo', ou: string, contenu: object | undefined, state?: object) => string;
before(async () => {
  const memoire = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (c: string) => memoire.get(c) ?? null, setItem: (c: string, v: string) => memoire.set(c, v), removeItem: (c: string) => memoire.delete(c) } });
  vite = await createServer({ root: 'site', configFile: 'site/vite.config.ts', logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
  const { Site } = await vite.ssrLoadModule('/src/public/Site.tsx') as { Site: ComponentType<{ depart?: object }> };
  const { FournisseurLangue } = await vite.ssrLoadModule('/src/langue.tsx') as { FournisseurLangue: ComponentType<object> };
  dessiner = (langue, ou, contenu, state) => {
    memoire.set('vl-langue', langue);
    return renderToString(e(MemoryRouter, { initialEntries: [{ pathname: ou, state }] }, e(FournisseurLangue, null, e(Site, contenu ? { depart: contenu } : {}))));
  };
});
after(() => vite.close());

const demande = (d: object, fait?: unknown) => ({ demande: d, fait });
const ECRANS: [string, string, object | undefined, object?][] = [
  ['accueil', '/', COMPLET], ['accueil sans rien', '/', { accueil: VIDE, offres: [] }], ['accueil, arrivages seuls', '/', { accueil: VIDE, offres: [OFFRES[3]] }], ['chargement', '/', undefined],
  ['poulets', '/poulets', COMPLET], ['poulets, aucun', '/poulets', { accueil: VIDE, offres: [] }], ['poulets, arrivages seuls', '/poulets', { accueil: VIDE, offres: [OFFRES[3]] }],
  ['fiche', '/offre/1', COMPLET], ['fiche avec photo', '/offre/2', COMPLET], ['fiche épuisée', '/offre/3', COMPLET], ['fiche arrivage', '/offre/4', COMPLET], ['fiche arrivage complet', '/offre/5', COMPLET], ['fiche partie', '/offre/99', COMPLET],
  ['poulets, plusieurs poids', '/poulets', PESES], ['accueil, plusieurs poids', '/', PESES], ['fiche, plusieurs poids', '/offre/1', PESES], ['fiche, un seul poulet d’une semaine', '/offre/7', PESES], ['fiche, un poids épuisé', '/offre/8', PESES],
  ['accueil, sans poids', '/', SANS_POIDS], ['poulets, sans poids', '/poulets', SANS_POIDS], ['fiche, sans poids', '/offre/1', SANS_POIDS], ['commande, sans poids', '/offre/1', SANS_POIDS, demande({ quoi: 'offre', offreId: 1, quantite: 5, pretACuire: false })], ['poulets, un poids et un inconnu', '/poulets', { accueil: PLEIN, offres: [poulet(1), poulet(2, { poids: null })] }],
  ['expert', '/babacar', COMPLET], ['vie privée', '/confidentialite', COMPLET], ['conditions générales', '/conditions', COMPLET], ['mentions légales', '/mentions-legales', COMPLET], ['page inconnue', '/xyz', COMPLET], ['liste sans aucun poulet', '/poulets', { accueil: VIDE, offres: [] }], ['demande sans stock', '/', { accueil: VIDE, offres: [] }, demande({ quoi: 'libre', quantite: 2 })],
  ...FETES.flatMap(({ code }): [string, string, object][] => [false, true].map((confirmee) => [`fête ${code}, ${confirmee ? 'confirmée' : 'à confirmer'}`, '/', { ...COMPLET, accueil: { ...PLEIN, fete: { ...PLEIN.fete!, code, texteFr: null, texteWo: null, jour: code === 'ANNIVERSAIRE' ? null : plusJours(jourDakar(), 9), confirmee } } }])),
  ['commande', '/offre/1', COMPLET, demande({ quoi: 'offre', offreId: 1, quantite: 60, pretACuire: true })], ['réservation', '/offre/4', COMPLET, demande({ quoi: 'offre', offreId: 4, quantite: 1, pretACuire: false })],
  ['réservation, trop demandé', '/offre/4', COMPLET, demande({ quoi: 'offre', offreId: 4, quantite: 421, pretACuire: false })], ['réservation, complet', '/offre/5', COMPLET, demande({ quoi: 'offre', offreId: 5, quantite: 1, pretACuire: false })],
  ['commander à nouveau', '/', COMPLET, demande({ quoi: 'offre', offreId: 1, quantite: 5, pretACuire: false, encore: true })], ['demande libre', '/', COMPLET, demande({ quoi: 'libre', quantite: 200 })], ['demande libre, mariage', '/', COMPLET, demande({ quoi: 'libre', quantite: 100, occasion: 'MARIAGE' })],
  ['prévenez-moi', '/offre/3', COMPLET, demande({ quoi: 'prevenir', offreId: 3 })], ['offre partie pendant la commande', '/', COMPLET, demande({ quoi: 'offre', offreId: 99, quantite: 5, pretACuire: false })],
  ['commande enregistrée', '/offre/1', COMPLET, demande({ quoi: 'offre', offreId: 1, quantite: 60, pretACuire: true }, { reference: 'VL-0001', message: MESSAGE('wo'), lienWhatsApp: 'https://wa.me/221774836390' })],
  ['demande notée', '/offre/3', COMPLET, demande({ quoi: 'prevenir', offreId: 3 }, 'prevenu')],
];

test('aucun texte français ne reste quand le wolof est choisi', () => {
  for (const [nom, ou, contenu, state] of ECRANS) {
    const vus = lisible(dessiner('wo', ou, contenu, state));
    assert.ok(vus.length > 5, `${nom} : page vide`);
    assert.deepEqual(vus.filter((s) => !enWolof(s)), [], `Texte français dans « ${nom} »`);
  }
});

test('le contrôle du wolof voit bien le français', () => {
  const trouves = lisible(dessiner('fr', '/', COMPLET)).filter((s) => !enWolof(s));
  for (const s of ['Commander des poulets', 'Poulet vivant', 'Prochains arrivages', 'Restaurant, Rufisque', 'Babacar vous donne le prix sur WhatsApp.']) assert.ok(trouves.includes(s), `« ${s} » n’a pas été vu`);
  assert.equal(enWolof('Bonjour Babacar.'), false);
});

test('chaque texte a sa version en wolof', () => {
  const pareils = Object.entries(TEXTES).filter(([, [fr, wo]]) => { const w = aplatir(wo); return aplatir(fr).length !== w.length || aplatir(fr).some((s, i) => s === w[i]); }).map(([cle]) => cle);
  assert.deepEqual(pareils, ['e2_h'], 'Seul « Babacar » est pareil dans les deux langues');
  assert.equal(MESSAGE('wo').split('\n').some((l) => l && MESSAGE('fr').split('\n').includes(l) && !/^(Tel|Tél)/.test(l)), false);
});

test('la barre de stock vient seulement quand il en reste peu', () => {
  const barres = (stock: number, stockReference: number) => dessiner('fr', '/', { accueil: PLEIN, offres: [poulet(1, { stock, stockReference })] }).split('class="jauge').length - 1;
  assert.deepEqual([barres(600, 600), barres(180, 600), barres(179, 600), barres(1, 600)], [0, 0, 1, 1]);
});

test('une partie sans contenu n’apparaît pas', () => {
  const plein = dessiner('fr', '/', COMPLET), vide = dessiner('fr', '/', { accueil: VIDE, offres: OFFRES });
  for (const [quoi, marque] of [['avis', 'Ce que disent les clients'], ['fête', 'Un mariage à préparer'], ['vocal', 'Écouter en wolof'], ['photo', '/babacar.jpg'], ['photo au travail', '/travail.jpg'], ['photo en livraison', '/livraison.jpg'], ['compteur', 'poulets disponibles aujourd’hui']] as const) {
    assert.ok(plein.includes(marque), `${quoi} absent quand il existe`);
    assert.ok(!vide.includes(marque), `${quoi} visible sans contenu`);
  }
  // Le nom du client et sa zone seulement s'ils sont donnés.
  const seul = dessiner('fr', '/', { ...COMPLET, accueil: { ...PLEIN, avis: [{ ...PLEIN.avis[0]!, nom: null, zone: null }] } });
  assert.ok(/<figcaption><b>Awa<\/b><span>Restaurant, Rufisque<\/span><\/figcaption>/.test(plein) && /<figcaption><span>Restaurant<\/span><\/figcaption>/.test(seul));
  // Un seul avis : rien à faire défiler, donc aucun bouton. Trois avis : les boutons, et un seul se lit.
  assert.ok(!plein.includes('Avis suivant'));
  const trois = dessiner('fr', '/', { ...COMPLET, accueil: { ...PLEIN, avis: [1, 2, 3].map((id) => ({ ...PLEIN.avis[0]!, id })) } });
  assert.deepEqual([trois.includes('Avis suivant'), (trois.match(/<figure/g) ?? []).length, (trois.match(/<figure[^>]*aria-hidden="true"/g) ?? []).length], [true, 3, 2]);
  // Une fête sans texte wolof ne montre pas du français.
  assert.ok(!dessiner('wo', '/', { ...COMPLET, accueil: { ...PLEIN, fete: { ...PLEIN.fete!, nomWo: null } } }).includes('mariage à préparer'));
  // La fête passe avant tout le reste, avec les prochains arrivages encore ouverts : ni les poulets déjà là, ni l'arrivage complet.
  const fete = plein.slice(plein.indexOf('class="fete '), plein.indexOf('class="bab band"'));
  assert.deepEqual([...fete.matchAll(/href="(\/offre\/\d+)"/g)].map((m) => m[1]), ['/offre/4']);
  assert.ok(fete.includes('Prêts le 10 janvier'));
  for (const [nom, ou, contenu, state] of ECRANS) assert.doesNotMatch(dessiner('fr', ou, contenu, state), /à venir|exemple d|maquette/i, nom);
});

test('Babacar au centre : le titre, puis sa section avant les offres, belle même sans photo ni vocal', () => {
  for (const langue of ['fr', 'wo'] as const) for (const accueil of [PLEIN, VIDE]) {
    const html = dessiner(langue, '/', { accueil, offres: OFFRES }), rang = langue === 'wo' ? 1 : 0, vus = lisible(html), pleine = accueil === PLEIN;
    // L'année des débuts donnée par Babacar : le site compte. Sans elle : aucun chiffre, ni ici ni sur la page de l'expert.
    const avecAns = (s: string): string => s.replace('{ans}', langue === 'wo' ? '6\u00a0at' : '6\u00a0ans'), phraseBab = pleine ? avecAns(TEXTES.bab_p[rang]) : TEXTES.bab_sans[rang], reperes = TEXTES.bab_r[rang].filter((r) => pleine || !r.includes('{ans}')).map(avecAns);
    assert.equal(reperes.length, pleine ? 2 : 1);
    assert.ok(vus.includes(TEXTES.une_h[rang]), 'le grand titre');
    assert.ok(vus.includes(TEXTES.bab_h[rang]), 'le nom de la section');
    const section = html.indexOf('class="nom'), offres = html.indexOf(TEXTES.offres_h[rang]);
    assert.ok(section > 0 && section < offres, 'sa section vient avant les offres');
    assert.ok(vus.includes(TEXTES.ecrire[rang]) && /class="heure/.test(html), 'WhatsApp et heures de réponse');
    assert.ok(vus.includes(phraseBab), 'sa phrase');
    // Les deux repères répètent la phrase : ils sont seulement sur la page de l'expert, où elle n'est pas.
    for (const phrase of reperes) assert.ok(!vus.includes(phrase), phrase);
    const expert = lisible(dessiner(langue, '/babacar', { accueil, offres: OFFRES }));
    for (const phrase of reperes) assert.ok(expert.includes(phrase), phrase);
    if (!pleine) for (const v of [...vus, ...expert]) assert.doesNotMatch(v, /\{ans\}|\d\s*(ans\b|at\b)/, 'aucun nombre d’années inventé');
    assert.ok(!expert.includes(phraseBab), 'la phrase entière reste sur l’accueil');
    const bab = html.slice(html.indexOf('class="bab'), offres);
    assert.equal((bab.match(/<img/g) ?? []).length, pleine ? 4 : 0, 'aucune image à la place d’une photo absente');
    assert.equal(/<audio|class="voix"/.test(bab), pleine, 'aucun bouton vocal vide');
    assert.equal(vus.some((v) => v.trim() === (rang ? PLEIN.vocalTexteWo : PLEIN.vocalTexteFr)), pleine, 'le texte du message, à côté du son');
    if (pleine) assert.ok(/<audio[^>]*preload="none"/.test(bab) && !/autoplay/i.test(bab), 'le son ne part jamais tout seul');
    assert.equal(/class="(portrait|autour)"/.test(bab), pleine, 'aucun cadre vide');
  }
});

test('la photo et le vocal livrés avec le site : des tailles légères, et le français annoncé tant que ses mots en wolof manquent', () => {
  const { photoUrl, visageUrl, vocal } = surLeSite({ photo: null, photoRetiree: false, vocal: null, vocalRetire: false, texteFr: null, texteWo: null });
  const accueil = { ...VIDE, photoUrl, visageUrl, vocalUrl: vocal!.url, vocalTexteFr: vocal!.texteFr, vocalTexteWo: vocal!.texteWo };
  for (const langue of ['fr', 'wo'] as const) for (const ou of ['/', '/babacar']) {
    const html = dessiner(langue, ou, { accueil, offres: OFFRES }).replace(/<!-- -->/g, '');
    assert.match(html, /srcSet="\/images\/babacar-480\.webp 480w, \/images\/babacar-760\.webp 760w, \/images\/babacar-1080\.webp 1080w"/);
    assert.match(html, /<img src="\/images\/babacar-visage\.webp"/);
    assert.ok(lisible(html).includes('En français') && html.includes('Je m’appelle Babacar Jean Ndiaye. Ce site est fait pour vous, pour vendre et acheter des poulets facilement, rapidement et en toute confiance.'), `${langue}, ${ou}`);
    assert.equal((html.match(/Jean Ndiaye/g) ?? []).length, 1, 'son nom complet seulement dans ses propres mots');
    assert.ok(!html.includes('class="autour"'), 'pas de cadre vide pour les deux photos qui manquent');
  }
  // Ses mots en wolof arrivent : plus de français sur la page en wolof.
  const wo = dessiner('wo', '/', { accueil: { ...accueil, vocalTexteWo: 'Salaamaalekum, Babacar laa.' }, offres: OFFRES });
  assert.ok(!wo.includes('En français') && !wo.includes('Je m’appelle'));
  // Une photo ajoutée par Babacar n'a pas nos tailles.
  assert.ok(!dessiner('fr', '/', COMPLET).includes('srcSet'));
});

test('« Commander des poulets » : toujours le même bouton ; la liste s’il y a des poulets ou un arrivage, « Votre demande » sinon', () => {
  const bouton = (langue: 'fr' | 'wo', offres: OffrePublique[], disponibles: number) => /<div class="dispo">(<a|<button)[^>]*>([^<]*)</.exec(dessiner(langue, '/', { accueil: { ...PLEIN, disponibles }, offres }))!.slice(1);
  for (const [langue, mots] of [['fr', 'Commander des poulets'], ['wo', TEXTES.cmd_p[1]]] as const) {
    assert.deepEqual(bouton(langue, OFFRES, 440), ['<a', mots]);
    assert.deepEqual(bouton(langue, [OFFRES[3]!], 0), ['<a', mots], 'un arrivage se réserve');
    for (const offres of [[], [OFFRES[2]!], [OFFRES[4]!]]) assert.deepEqual(bouton(langue, offres, 0), ['<button', mots]);
  }
  for (const [nom, ou, contenu, state] of ECRANS) assert.doesNotMatch(dessiner('fr', ou, contenu, state), /grande quantité/i, nom);
  assert.ok(lisible(dessiner('fr', '/offre/1', COMPLET).replace(/<!-- -->/g, '').replaceAll('\u00a0', ' ')).includes('Il vous en faut plus de 420 ?') && dessiner('fr', '/offre/1', COMPLET).includes('>Faire une demande<'));
});

test('à toute heure : le site le dit la nuit aussi, quelle que soit la façon de le régler', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-28T03:00:00Z') });
  for (const [heureDebut, heureFin] of [[8, 8], [0, 24], [23, 23]] as const) for (const [langue, phrase] of [['fr', 'Babacar répond à toute heure.'], ['wo', 'Babacar dafay tontu saa yu nekk.']] as const) {
    const html = dessiner(langue, '/', { accueil: { ...PLEIN, heureDebut, heureFin }, offres: OFFRES });
    assert.ok(lisible(html).includes(phrase) && html.includes('class="heure la"'), `${langue}, ${heureDebut} à ${heureFin}`);
  }
});

test('Babacar répond de 8 h à minuit, heure de Dakar : 7 h 59, 8 h, 23 h 59 et minuit', (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const avec = (heureFin: number) => ({ accueil: { ...PLEIN, heureFin }, offres: OFFRES });
  for (const [moment, la] of [['2026-12-28T07:59:59Z', false], ['2026-12-28T08:00:00Z', true], ['2026-12-28T23:59:59Z', true], ['2026-12-29T00:00:00Z', false]] as const) {
    t.mock.timers.setTime(Date.parse(moment));
    for (const ou of ['/', '/babacar']) {
      const fr = dessiner('fr', ou, avec(24)).replaceAll('\u00a0', ' '), wo = dessiner('wo', ou, avec(24)).replaceAll('\u00a0', ' ');
      assert.ok(lisible(fr).includes(la ? 'Babacar est disponible. Il répond de 8 h à minuit.' : 'Babacar répond de 8 h à minuit. Vous pouvez déjà lui écrire.'), `${moment} ${ou}`);
      assert.ok(lisible(wo).includes(la ? 'Babacar mungi fi. Dafay tontu 8h ba xaaju guddi.' : 'Babacar dafay tontu 8h ba xaaju guddi. Mën nga ko bind ba noppi.'), `${moment} ${ou}, wolof`);
      assert.equal(/class="heure la"/.test(fr), la, `le point vert, ${moment}`);
      for (const s of [...lisible(fr), ...lisible(wo)]) assert.doesNotMatch(s, /(à|ba) 24 ?h/);
    }
  }
  // Si Babacar choisit une autre heure plus tard.
  assert.ok(lisible(dessiner('fr', '/', avec(22)).replaceAll('\u00a0', ' ')).includes('Babacar répond de 8 h à 22 h. Vous pouvez déjà lui écrire.'));
});

test('le pied de page : ses liens, l’année qui change seule et l’auteur du site', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-31T23:59:00Z') });
  const pied = (langue: 'fr' | 'wo') => { const html = dessiner(langue, '/', COMPLET); return html.slice(html.indexOf('<footer'), html.indexOf('</footer>')).replace(/<!-- -->/g, ''); };
  for (const langue of ['fr', 'wo'] as const) {
    const p = pied(langue);
    for (const ou of ['/poulets', '/babacar', '/conditions', '/confidentialite', '/mentions-legales']) assert.ok(p.includes(`href="${ou}"`), ou);
    assert.match(p, /href="https:\/\/wa\.me\/221774836390/);
    assert.match(p, /<a href="https:\/\/falloumn\.netlify\.app" target="_blank" rel="noopener noreferrer">Fallou Mbacké Ndiaye<\/a>/);
    assert.ok(p.includes('© 2026 Volaille Link') && !/espace|admin/i.test(p));
  }
  t.mock.timers.setTime(Date.parse('2027-01-01T00:00:00Z'));
  assert.ok(pied('fr').includes('© 2027 Volaille Link'));
});

test('les pages légales : datées, et le nom complet de Babacar seulement là où il faut', () => {
  for (const [nom, ou, contenu, state] of ECRANS) assert.equal(dessiner('fr', ou, contenu, state).includes('Jean Ndiaye'), ou === '/conditions' || ou === '/mentions-legales', nom);
  for (const ou of ['/conditions', '/confidentialite', '/mentions-legales']) assert.match(dessiner('fr', ou, COMPLET), /Version du (1er|\d+) \S+ 20\d\d/, ou);
  const absents = manques(), [conditions, mentions] = ['/conditions', '/mentions-legales'].map((ou) => dessiner('fr', ou, COMPLET).replace(/<!--.*?-->/g, '').replace(/\u00a0/g, ' ')) as [string, string];
  assert.equal(conditions.includes('Brouillon'), absents.length > 0);
  for (const c of absents) assert.ok((conditions + mentions).includes(`À compléter : ${QUESTIONS[c]}`), `${c} manque et ne se voit pas`);
  assert.ok(conditions.includes('À partir de 50 poulets') && mentions.includes('+221 77 483 63 90'));
});

test('l’étal : une offre en grand, celle qui a une photo, puis les autres, sans les épuisées', () => {
  const html = dessiner('fr', '/', COMPLET), etal = html.slice(html.indexOf('class="etal'), html.indexOf('haut-duo'));
  assert.deepEqual([...etal.matchAll(/href="\/offre\/(\d)"/g)].map((m) => m[1]), ['2', '1']);
  assert.ok(lisible(etal).includes('Derniers poulets'));
});

test('« Admin » est le seul chemin vers l’espace : en haut sur ordinateur, dans le menu du bas sur téléphone, le même en wolof', () => {
  for (const langue of ['fr', 'wo'] as const) for (const [nom, ou, contenu, state] of ECRANS) {
    const html = dessiner(langue, ou, contenu, state), liens = html.match(/<a [^>]*href="\/espace[^>]*>.*?<\/a>/g) ?? [];
    assert.equal(liens.length, 2, `${langue}, ${nom}`);
    for (const lien of liens) {
      assert.equal(lien.replace(/<[^>]*>/g, ''), 'Admin', nom);
      assert.match(lien, /href="\/espace"/);
      assert.doesNotMatch(lien, /target=/, 'le même onglet');
    }
    assert.match(html, /<header.*?href="\/espace".*?<\/header>/s, nom);
    assert.match(html, /<nav class="bas".*?href="\/espace".*?<\/nav>/s, nom);
    // Aucune autre adresse de l'espace, et rien qui dise si quelqu'un est connecté.
    assert.equal(html.split('/espace').length, 3, nom);
    assert.doesNotMatch(html, /\/api\/|déconnecter/i, nom);
  }
});

test('un arrivage complet le dit dans les deux langues, sans bouton pour réserver', () => {
  for (const [langue, complet, reserver, epuise] of [['fr', 'Complet', 'Réserver', 'Épuisé'], ['wo', 'Fees na', 'Reserwe', 'Jeex na']] as const) {
    const fiche = lisible(dessiner(langue, '/offre/5', COMPLET)), liste = lisible(dessiner(langue, '/poulets', { accueil: PLEIN, offres: [OFFRES[4]] }));
    for (const vus of [fiche, liste]) assert.ok(vus.includes(complet) && !vus.some((s) => s.startsWith(epuise)), langue);
    assert.ok(!fiche.includes(reserver));
    // Le formulaire rouvert après un rechargement : le même refus, et plus de bouton d'envoi.
    const envoi = TEXTES.cmd_wa[langue === 'wo' ? 1 : 0], ouvert = (offreId: number, quantite: number) => dessiner(langue, `/offre/${offreId}`, COMPLET, demande({ quoi: 'offre', offreId, quantite, pretACuire: false }));
    assert.ok(!lisible(ouvert(5, 10)).includes(envoi) && ouvert(5, 10).includes(TEXTES.err_complet[langue === 'wo' ? 1 : 0].slice(0, 12)));
    assert.match(ouvert(4, 421), /420/);
    assert.match(ouvert(4, 421), /<button class="btn or envoyer" disabled=""/);
    assert.ok(lisible(dessiner(langue, '/offre/4', COMPLET)).includes(reserver), 'le bouton existe quand il reste des poulets');
  }
});

test('la date du jour sert de premier jour possible', () => {
  assert.ok(dessiner('fr', '/', COMPLET, demande({ quoi: 'libre', quantite: 200 })).includes(`min="${jourDakar()}"`));
});

test('l’accueil dit une seule fois comment avoir le prix, sous le titre des offres', () => {
  for (const langue of ['fr', 'wo'] as const) {
    const html = dessiner(langue, '/', COMPLET), rang = langue === 'wo' ? 1 : 0;
    assert.equal(html.split(TEXTES.prix[rang]).length, 2, langue);
    assert.ok(html.includes(`<h2>${TEXTES.offres_h[rang]}</h2><p class="prix-une">${TEXTES.prix[rang]}</p>`), langue);
  }
});

test('« Photo d’illustration » : seulement quand Babacar l’a coché, et au singulier pour une seule image', () => {
  const mention = (ou: string, photoIllustration: boolean): string[] => lisible(dessiner('fr', ou, { accueil: PLEIN, offres: [{ ...OFFRES[0]!, photoUrl: '/vraie.jpg', photoIllustration }] })).filter((s) => /illustration/.test(s));
  for (const ou of ['/poulets', '/offre/1']) { assert.deepEqual(mention(ou, true), ['Photo d’illustration'], ou); assert.deepEqual(mention(ou, false), [], ou); }
  // Sur l'accueil, « vivant ou prêt à cuire » montre deux images du site, qui ne sont pas de Babacar.
  assert.deepEqual(mention('/', false), ['Photos d’illustration']);
  assert.deepEqual(mention('/', true), ['Photo d’illustration', 'Photos d’illustration']);
});

test('la liste des poulets : le prix une seule fois, et trois états à trois endroits', () => {
  const html = dessiner('fr', '/poulets', COMPLET), fois = (s: string): number => html.split(s).length - 1;
  assert.equal(fois(TEXTES.prix[0]), 1, 'le prix une seule fois');
  const [presents, arrivages, epuises] = [html.indexOf(TEXTES.offres_h[0]), html.indexOf('class="part arrivages"'), html.indexOf('class="part epuises"')] as [number, number, number];
  assert.ok(presents > 0 && presents < arrivages && arrivages < epuises, 'disponibles, puis arrivages, puis épuisés');
  const ou = (id: number): number => html.indexOf(`href="/offre/${id}"`);
  for (const o of OFFRES) {
    const place = ou(o.id), attendu = o.disponibleLe ? place > arrivages && place < epuises : o.stock ? place > presents && place < arrivages : place > epuises;
    assert.ok(attendu, `offre ${o.id} au mauvais endroit`);
  }
  assert.equal(fois(TEXTES.illu[0]), OFFRES.filter((o) => o.photoUrl && o.photoIllustration).length, 'la mention sur chaque photo d’illustration');
});

test('plusieurs lots du même poulet : une ligne, puis le client choisit son poids sur la fiche', () => {
  const lire = (ou: string, offres = LOTS): string => lisible(dessiner('fr', ou, { accueil: PLEIN, offres }).replace(/<!-- -->/g, '')).join(' ').replaceAll('\u00a0', ' ').replaceAll('\u2060', ''), html = dessiner('fr', '/poulets', PESES);
  assert.deepEqual([...html.matchAll(/class="offre ligne[^"]*" href="([^"]*)"/g)].map((m) => m[1]), ['/offre/1'], 'une seule ligne');
  assert.match(lire('/poulets'), / 2 poids au choix /, 'l’épuisé ne compte pas');
  assert.match(lire('/poulets', LOTS.map((o) => (o.id === 8 ? { ...o, stock: 5 } : o))), / 3 poids au choix /); assert.match(lire('/poulets'), / 496 poulets /, 'tout ce qui reste, compté ensemble');
  assert.match(lire('/poulets', LOTS.slice(0, 3)), / 1,5 – 1,8 kg ou 2,5 kg /); assert.match(lire('/poulets', LOTS.slice(0, 2)), / Keur Massar 1,5 – 1,8 kg /);
  // Le poids de l'adresse est choisi ; chez deux éleveurs, il se compte ensemble.
  const fiche = dessiner('fr', '/offre/1', PESES), choix = [.../<button type="button" aria-pressed="(true|false)">(.*?)<\/button>/g[Symbol.matchAll](/class="choix poids-c".*?<\/div>/s.exec(fiche)![0])].map((m) => `${m[1] === 'true' ? '* ' : ''}${m[2]!.replace(/<small>/, ' | ').replace(/<[^>]*>/g, '').replaceAll('\u00a0', ' ').replaceAll('\u2060', '')}`);
  assert.deepEqual(choix, ['1 – 1,2 kg | Épuisé pour le moment', '* 1,5 – 1,8 kg, Coqs | 450 poulets', '1,5 – 1,8 kg, Poules | 9 poulets', '2,5 kg | 25 poulets', 'Poids à demander à Babacar | 12 poulets']);
  assert.match(lire('/offre/1'), /Âge 7 – 8 semaines Coqs ou poules Coqs/); assert.match(lire('/offre/7'), /Âge 1 semaine Coqs ou poules Poules/); assert.doesNotMatch(lire('/offre/9'), /Âge/);
  assert.match(lire('/offre/8'), /Prévenez-moi/); assert.match(lire('/offre/1'), /plus de 450/);
  assert.doesNotMatch(lire('/offre/1', [LOTS[0]!]), /Quel poids/, 'un seul poids : rien à choisir');
});

test('poids pas connu : « Poids à demander à Babacar » partout, le lot reste visible sans filtre, et le message ne l’invente pas', () => {
  const lire = (ou: string, offres: OffrePublique[], state?: object): string => lisible(dessiner('fr', ou, { accueil: PLEIN, offres }, state).replace(/<!-- -->/g, '')).join(' ').replaceAll('\u00a0', ' ').replaceAll('\u2060', ''), seul = [poulet(1, { poids: null })];
  assert.match(lire('/', seul), /Keur Massar, Poids à demander à Babacar/); assert.match(lire('/poulets', seul), /Keur Massar Poids à demander à Babacar/); assert.match(lire('/offre/1', seul), /Poids à demander à Babacar Zone de l’éleveur/); assert.doesNotMatch(lire('/offre/1', seul), /Quel poids/);
  assert.match(lire('/poulets', [poulet(1), poulet(2, { poids: null })]), / 1,5 – 1,8 kg ou poids à demander /);
  const commande = lire('/offre/1', seul, demande({ quoi: 'offre', offreId: 1, quantite: 5, pretACuire: false }));
  assert.match(commande, /Poids à demander à Babacar/); assert.match(commande, /Produit : 5 × Poulet de chair, vivants/); assert.doesNotMatch(commande, /Poids : |null|undefined/);
  const offres = [poulet(1, { poids: null }), poulet(2, { zone: 'Rufisque' }), poulet(3, { typeId: 2, poids: '2 kg' })], lignes = (poids: number): string[] => { localStorage.setItem('vl-filtres', JSON.stringify({ poids })); try { return [...dessiner('fr', '/poulets', { accueil: PLEIN, offres }).matchAll(/class="offre ligne[^"]*" href="\/offre\/(\d+)"/g)].map((m) => m[1]!); } finally { localStorage.removeItem('vl-filtres'); } };
  assert.deepEqual([lignes(-1), lignes(1), lignes(2)], [['1', '2', '3'], ['2'], ['3']]);
});

test('les filtres se montrent seulement s’il y a à choisir, et un vieux filtre ne cache rien', () => {
  const filtres = (offres: OffrePublique[], choisis?: object): string[] => { if (choisis) localStorage.setItem('vl-filtres', JSON.stringify(choisis)); try { const h = dessiner('fr', '/poulets', { accueil: PLEIN, offres }); return [...(h.includes('class="puces"') ? ['type'] : []), ...[...h.matchAll(/<select name="(\w+)"/g)].map((m) => m[1]!)]; } finally { localStorage.removeItem('vl-filtres'); } };
  assert.deepEqual(filtres([poulet(1, { stock: 6 })]), []); assert.deepEqual(filtres([poulet(1)]), ['quantite']);
  assert.deepEqual(filtres([poulet(1), poulet(2, { zone: 'Rufisque' })]), ['zone', 'quantite']); assert.deepEqual(filtres([poulet(1), poulet(2, { typeId: 2, poids: '2 kg' })]), ['type', 'poids', 'quantite']);
  const lignes = (choisis: object): string[] => { localStorage.setItem('vl-filtres', JSON.stringify(choisis)); try { return [...dessiner('fr', '/poulets', PESES).matchAll(/class="offre ligne[^"]*" href="\/offre\/(\d+)"/g)].map((m) => m[1]!); } finally { localStorage.removeItem('vl-filtres'); } };
  assert.deepEqual([lignes({ poids: 2 }), lignes({ poids: 1 }), lignes({ quantite: 100 }), lignes({ quantite: 26, poids: 2 }), lignes({ zone: 'Partie', poids: 9 })], [['7'], ['1'], ['1'], [], ['1']], 'la ligne mène au poids demandé');
});

test('la fiche : la vraie date du stock, et une photo passe avant le dessin', () => {
  const fiche = (o: object): string => dessiner('fr', '/offre/1', { accueil: PLEIN, offres: [{ ...OFFRES[0]!, ...o }] }), image = (html: string): string => /<div class="fiche"><div class="img"[^>]*>(.*?)<\/div>/s.exec(html)![1]!;
  assert.ok(fiche({ stockVerifieLe: new Date().toISOString() }).includes('Mis à jour aujourd’hui'));
  assert.ok(fiche({ stockVerifieLe: new Date(Date.now() - 864e5).toISOString() }).includes('Mis à jour hier'));
  assert.match(image(fiche({ photoUrl: '/vraie.jpg', photoIllustration: false })), /^<img class="ph" src="\/vraie.jpg"[^>]*>$/);
  assert.match(image(fiche({ photoUrl: null })), /^<svg/);
});

test('sans photo, chaque type a sa propre forme, pas seulement sa couleur', async () => {
  const { Poulet } = await vite.ssrLoadModule('/src/Poulet.tsx') as { Poulet: ComponentType<{ typeId: number }> };
  // Le dessin sans ses couleurs : il ne reste que les formes.
  const formes = [1, 2, 3, 4, 9].map((typeId) => renderToString(e(Poulet, { typeId })).replace(/ (fill|stroke|opacity)="[^"]*"/g, ''));
  assert.equal(new Set(formes).size, 5);
});

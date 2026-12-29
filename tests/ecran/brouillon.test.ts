import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Accueil, OffrePublique } from '../../partage/modeles.ts';
import { CHROME, ouvrirNavigateur, servir, type Onglet } from './navigateur.ts';

// Ce qui est écrit ne se perd pas, « Mes poulets », « C'est sur le site », un avis corrigé, et la page du client qui se met à jour seule.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : les brouillons ne sont pas contrôlés';
const LA = new Date().toISOString();
const type = (id: number, nomFr: string, plus: object = {}) => ({ id, nomFr, nomWo: null, descriptionFr: null, descriptionWo: null, photoUrl: null, rare: false, masque: false, ...plus });
const offre = (id: number, plus: object = {}) => ({ id, typeId: 1, nomType: 'Poulet de chair', eleveurId: 1, nomEleveur: 'Modou', zone: 'Keur Massar', eleveurActif: true, poids: null, stock: 60, stockReference: 60, prixEleveur: 3000, prixVente: 3500, photoUrl: null, photoIllustration: false, ageSemaines: null, sexe: null, note: null, visible: true,
  disponibleLe: null, stockVerifieLe: LA, exemple: false, demandes: 0, gardes: 0, reservations: 0, compteLe: null, prevus: null, arrives: null, attentes: 0, enVente: true, ...plus });
const AVIS = { id: 4, texte: 'Tres bon poulets.', textePremier: null, modifieLe: null, genre: 'PARTICULIER', zone: 'Pikine', nom: 'Awa', nomClient: null, reference: null, accord: true, accordLe: LA, accordNom: false, accordNomLe: null, publie: true, recuLe: LA };
const depart = (): Record<string, unknown> => ({ '/api/moi': { ok: true }, '/api/deconnexion': { ok: true }, '/api/espace/offres': [offre(1)], '/api/espace/types': [type(1, 'Poulet de chair'), type(2, 'Poulet du pays'), type(9, 'Poulet Brahma', { rare: true, masque: true })], '/api/espace/photos': { disponibles: true },
  '/api/espace/eleveurs': [{ id: 1, nom: 'Modou', telephone: null, adresse: null, zone: 'Keur Massar', notes: null, actif: true, poulets: 60, exemple: false }],
  '/api/espace/reglages': { whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: ['WAVE'], adresseSite: null, rappelA: '07:30', cleNotifications: null }, '/api/espace/notifications': { appareils: 0 },
  '/api/espace/aujourdhui': { demandes: [], aLivrer: [], aRegler: [], enAttente: [], aConfirmer: [], gagneCeMois: 0, pouletsCeMois: 0, semaine: [], gagneAvant: 0, fetes: [], feteActive: null, resteAEncaisser: 0, dettes: [], reserves: [] }, '/api/espace/avis': { avis: [AVIS], aDemander: [] }, '/api/espace/avis/4': { action: 8 },
  '/api/espace/types/1': { action: 6 }, '/api/espace/types/9': { action: 6 }, '/api/espace/types/ranger': { action: null } });

let nav: Awaited<ReturnType<typeof ouvrirNavigateur>>, site: Awaited<ReturnType<typeof servir>>;
let reponses = depart();
before(async () => { if (!sauter) [nav, site] = await Promise.all([ouvrirNavigateur(), servir(reponses)]); });
after(async () => { site?.fermer(); await nav?.fermer(); });
const remettre = () => { for (const k of Object.keys(reponses)) delete reponses[k]; Object.assign(reponses, depart()); site.recus.length = 0; };
const envois = () => site.recus.filter((r) => r.methode !== 'GET' && r.chemin.startsWith('/api/')).map((r) => [`${r.methode} ${r.chemin.replace('/api/espace', '')}`, r.corps ? JSON.parse(r.corps) as Record<string, unknown> : null] as const);

const bouton = (t: string) => `[...document.querySelectorAll('button,summary')].find(b=>b.textContent.startsWith(${JSON.stringify(t)})&&!b.disabled)`;
const outils = (o: Onglet) => ({
  /** Les essais partagent le même navigateur : chacun part d'un téléphone vide. */
  vider: (adresse = site.adresse) => o.cmd('Storage.clearDataForOrigin', { origin: adresse, storageTypes: 'local_storage' }),
  toucher: async (t: string) => { await o.jusqua(bouton(t)); await o.lire(`${bouton(t)}.click()`); },
  aller: async (page: string) => { await o.cmd('Page.navigate', { url: `${site.adresse}${page}` }); await o.jusqua(`document.readyState==='complete'&&!document.querySelector('.porte')`); },
  /** Comme au clavier : React voit chaque valeur. */
  ecrire: (nom: string, v: string) => o.lire(`(()=>{const e=document.querySelector('[name=${nom}]');Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,${JSON.stringify(v)});for(const q of ['input','change'])e.dispatchEvent(new Event(q,{bubbles:true}))})()`),
  valeur: (nom: string) => o.lire<string | null>(`document.querySelector('[name=${nom}]')?.value??null`),
  /** Rien ne dépasse du panneau, et chaque bouton se touche. */
  propre: async (l: number) => assert.deepEqual(await o.lire(`(()=>{const p=document.querySelector('.tir')??document.querySelector('.zone'),r=p.getBoundingClientRect();return [p.scrollWidth<=p.clientWidth+1,[...p.querySelectorAll('button,summary,select,a.btn')].filter(b=>{const x=b.getBoundingClientRect();return x.width&&(x.height<43.5||x.left<r.left-1||x.right>r.right+1)}).map(b=>b.textContent+' '+Math.round(b.getBoundingClientRect().height))]})()`), [true, []], `${l} px`),
});

for (const [l, h] of [[320, 640], [390, 844], [1280, 800]] as const) test(`« Ajouter des poulets » : fermé, page changée ou rechargée, tout revient ; puis « C’est sur le site », ${l} px`, { skip: sauter }, async () => {
  remettre();
  const o = await nav.onglet(l, h), { toucher, aller, ecrire, valeur, propre, vider } = outils(o);
  try {
    await vider();
    await aller('/espace/stocks'); await toucher('Ajouter des poulets'); await o.jusqua(`document.querySelector('[name=stock]')`);
    await ecrire('type', '+'); await o.jusqua(`document.querySelector('[name=typeNom]')`);
    await ecrire('typeNom', 'Poulet Sussex'); await ecrire('typeMots', 'Blanc et tendre.'); await o.lire(`document.querySelector('[name=typeRare]').click()`);
    await ecrire('poidsDe', '1,5'); await ecrire('poidsA', '1,8'); await ecrire('stock', '25'); await ecrire('prixEleveur', '3000'); await ecrire('prixVente', '3600'); await ecrire('note', 'Chez sa sœur');
    await o.lire(`document.querySelector('[name^=prets][value=non]').click()`); await o.jusqua(`document.querySelector('[name=date]')`); await ecrire('date', '2030-01-10');
    await propre(l);
    // Fermé, puis rouvert.
    await o.lire(`document.querySelector('.tir .ft button').click()`); await o.jusqua(`!document.querySelector('.tir')`);
    await toucher('Ajouter des poulets'); await o.jusqua(`document.querySelector('.commence')`); await propre(l);
    assert.match(await o.lire<string>(`document.querySelector('.commence').innerText`), /Vous aviez commencé\.[\s\S]*Continuer[\s\S]*Recommencer/);
    // Une autre page, puis un rechargement complet.
    await aller('/espace/avis'); await aller('/espace/stocks'); await toucher('Ajouter des poulets'); await toucher('Continuer');
    await o.jusqua(`document.querySelector('[name=date]')?.value==='2030-01-10'&&document.querySelector('[name=typeNom]')?.value==='Poulet Sussex'`);
    assert.deepEqual(await Promise.all(['type', 'typeMots', 'poidsDe', 'poidsA', 'stock', 'prixEleveur', 'prixVente', 'note'].map(valeur)), ['+', 'Blanc et tendre.', '1,5', '1,8', '25', '3000', '3600', 'Chez sa sœur']);
    assert.deepEqual(await o.lire(`[document.querySelector('[name=typeRare]').checked,document.querySelector('[name^=prets][value=non]').checked,document.querySelector('.somme').textContent.replace(/\\s/g,' ')]`), [true, true, 'Vous gagnez 600 F par poulet']);
    // Le serveur ne répond pas : l'erreur se lit, rien n'est perdu, même après un rechargement.
    await o.lire(`(()=>{const f=window.fetch;window.fetch=(u,i)=>i?.method==='POST'?Promise.reject(new TypeError('hors connexion')):f(u,i)})()`);
    await toucher('Voir le résumé'); await o.jusqua(`document.querySelector('.tir h2').textContent==='Tout est bon ?'`); await propre(l);
    assert.match(await o.lire<string>(`document.querySelector('.resume').innerText.replace(/\\s/g,' ')`), /25 × Poulet Sussex 1,5 à 1,8 kg, prêts le 10 janvier.* Éleveur 3 000 F, vente 3 600 F : vous gagnez 600 F par poulet Note : Chez sa sœur/);
    await toucher('Mettre sur le site'); await o.jusqua(`document.querySelector('.tir .err').textContent`);
    await toucher('Corriger'); await o.jusqua(`document.querySelector('[name=stock]')`); assert.equal(await valeur('stock'), '25');
    await aller('/espace/stocks'); await toucher('Ajouter des poulets'); await toucher('Continuer'); await o.jusqua(`document.querySelector('[name=date]')?.value`);
    // Cette fois ça passe.
    const neuve = offre(2, { typeId: 12, nomType: 'Poulet Sussex', stock: 25, disponibleLe: '2030-01-10' });
    reponses['/api/espace/types'] = [...depart()['/api/espace/types'] as object[], type(12, 'Poulet Sussex')];
    site.recus.length = 0;
    reponses['/api/espace/lots'] = { action: 7, offres: [neuve] };
    reponses['/api/espace/offres'] = [offre(1), neuve];
    await toucher('Voir le résumé'); await toucher('Mettre sur le site'); await o.jusqua(`document.querySelector('.tir h2')?.textContent==='C’est sur le site'`);
    const [ajouter, ...autres] = envois(), { cle, ...corps } = ajouter![1]!;
    assert.deepEqual([ajouter![0], autres], ['POST /lots', []], 'le nouveau poulet et son lot partent ensemble');
    assert.match(String(cle), /^[0-9a-f-]{36}$/);
    assert.deepEqual(corps, { eleveurId: 1, type: { nomFr: 'Poulet Sussex', nomWo: null, descriptionFr: 'Blanc et tendre.', descriptionWo: null, rare: true, photoUrl: null },
      lots: [{ typeId: null, poidsMin: 1500, poidsMax: 1800, stock: 25, prixEleveur: 3000, prixVente: 3600, disponibleLe: '2030-01-10', ageSemaines: null, sexe: null, note: 'Chez sa sœur', photoUrl: null, photoIllustration: false }] });
    assert.equal(await o.lire(`document.querySelector('.tir a.btn').getAttribute('href')+' '+document.querySelector('.tir a.btn').textContent`), '/offre/2 Voir comme un client');
    await propre(l);
    // Enregistré : le brouillon est parti.
    await toucher('Fermer'); await toucher('Ajouter des poulets'); await o.jusqua(`document.querySelector('[name=stock]')`);
    assert.equal(await valeur('stock'), '');
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); }
});

test('la déconnexion efface les brouillons, et un mot de passe n’est jamais gardé', { skip: sauter }, async () => {
  remettre();
  const o = await nav.onglet(1280, 800), { toucher, aller, ecrire } = outils(o), gardes = () => o.lire<string[]>(`Object.keys(localStorage).filter(k=>k.startsWith('vl-brouillon-'))`);
  try {
    await aller('/espace/eleveurs'); await toucher('Ajouter un éleveur'); await o.jusqua(`document.querySelector('[name=telephone]')`); await ecrire('nom', 'Fatou');
    assert.deepEqual(await gardes(), ['vl-brouillon-eleveur']);
    await aller('/espace/reglages'); await o.jusqua(`document.querySelectorAll('.regl').length>5`);
    await o.lire(`[...document.querySelectorAll('.regl')].find(r=>r.textContent.startsWith('Mot de passe')).querySelector('button').click()`); await o.jusqua(`document.querySelector('.tir input[type=password]')`);
    await o.lire(`document.querySelectorAll('.tir input[type=password]').forEach(e=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'SECRET-A-MOI');e.dispatchEvent(new Event('input',{bubbles:true}))})`);
    assert.equal(await o.lire(`JSON.stringify({...localStorage}).includes('SECRET-A-MOI')`), false);
    await o.lire(`document.querySelector('.tir .ft button').click()`); await toucher('Se déconnecter');
    await o.jusqua(`document.querySelector('input[type=password]')`);
    assert.deepEqual(await gardes(), []);
    // « Recommencer » efface aussi.
    await aller('/espace/eleveurs'); await toucher('Ajouter un éleveur'); await o.jusqua(`document.querySelector('[name=telephone]')`); await ecrire('nom', 'Fatou');
    await o.lire(`document.querySelector('.tir .ft button').click()`); await toucher('Ajouter un éleveur'); await toucher('Recommencer'); await o.jusqua(`document.querySelector('[name=nom]')`);
    assert.deepEqual([await o.lire(`document.querySelector('[name=nom]').value`), await gardes()], ['', []]);
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); }
});

test('pas visible : le panneau dit pourquoi et le corrige ; la liste des stocks le dit aussi', { skip: sauter }, async () => {
  remettre();
  const o = await nav.onglet(390, 844), { toucher, aller, ecrire, propre, vider } = outils(o);
  try {
    await vider();
    reponses['/api/espace/offres'] = [offre(3, { typeId: 9, nomType: 'Poulet Brahma', enVente: false })];
    await aller('/espace/stocks'); await o.jusqua(`document.querySelector('.stock .alerte')`);
    assert.match(await o.lire<string>(`document.querySelector('.stock .alerte').textContent`), /ce poulet est caché dans « Mes poulets »/);
    await toucher('Ajouter des poulets'); await o.jusqua(`document.querySelector('[name=stock]')`);
    await ecrire('type', '9'); await ecrire('poidsDe', '2'); await ecrire('stock', '5'); await ecrire('prixEleveur', '3000'); await ecrire('prixVente', '3500');
    reponses['/api/espace/lots'] = { action: 7, offres: [offre(3, { typeId: 9 })] };
    await toucher('Voir le résumé'); await toucher('Mettre sur le site'); await o.jusqua(`document.querySelector('.tir h2')?.textContent==='Pas encore sur le site'`); await propre(390);
    reponses['/api/espace/types'] = [type(9, 'Poulet Brahma')];
    await toucher('Montrer ce poulet'); await o.jusqua(`document.querySelector('.tir h2')?.textContent==='C’est sur le site'`);
    assert.deepEqual(envois().at(-1), ['PATCH /types/9', { masque: false }]);
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); }
});

for (const [l, h] of [[320, 640], [1280, 800]] as const) test(`« Mes poulets » : ranger, modifier, masquer, supprimer, ${l} px`, { skip: sauter }, async () => {
  remettre();
  const o = await nav.onglet(l, h), { toucher, aller, ecrire, propre, vider } = outils(o);
  try {
    await vider();
    await aller('/espace/reglages'); await o.jusqua(`document.querySelector('a[href="/espace/mes-poulets"]')`); await o.lire(`document.querySelector('a[href="/espace/mes-poulets"]').click()`);
    await o.jusqua(`document.querySelectorAll('[data-type]').length===3`); await propre(l);
    assert.match(await o.lire<string>(`document.querySelector('[data-type="9"]').innerText`), /Poulet Brahma[\s\S]*rare[\s\S]*Caché du site/);
    // Au téléphone, les flèches attendent « Changer l'ordre » ; sur l'ordinateur, elles sont là.
    const fleche = `document.querySelector('[aria-label="Descendre Poulet de chair"]').checkVisibility()`;
    assert.equal(await o.lire(fleche), l > 760);
    if (l < 760) { await toucher('Changer l’ordre'); await o.jusqua(fleche); await propre(l); }
    await o.lire(`document.querySelector('[aria-label="Descendre Poulet de chair"]').click()`); await o.jusqua(`document.querySelector('.toast.la')`);
    assert.deepEqual(envois(), [['POST /types/ranger', { ids: [2, 1, 9] }]]);
    await o.jusqua(`!document.querySelector('[aria-label="Descendre Poulet de chair"]').disabled`);
    if (l < 760) { await toucher('Terminé'); await o.jusqua(`!${fleche}`); }
    await o.lire(`document.querySelector('[data-type="1"] .act button:last-child').click()`); await o.jusqua(`document.querySelector('[name=typeNom]')`); await propre(l);
    await ecrire('typeMots', 'Idéal au four.'); await o.lire(`document.querySelector('[name=visible]').click()`);
    await toucher('Enregistrer'); await o.jusqua(`!document.querySelector('.tir')`);
    assert.deepEqual(envois().at(-1), ['PATCH /types/1', { nomFr: 'Poulet de chair', nomWo: null, descriptionFr: 'Idéal au four.', descriptionWo: null, rare: false, masque: true }]);
    await toucher('Créer un nouveau poulet'); await o.jusqua(`document.querySelector('[name=typeNom]')`); await ecrire('typeNom', 'poulet DU pays'); await toucher('Créer ce poulet');
    await o.jusqua(`document.querySelector('.tir .err').textContent==='Ce poulet est déjà dans votre liste.'`);
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); }
});

test('corriger un avis : un nouveau texte demande l’accord du client, et la première version se relit', { skip: sauter }, async () => {
  remettre();
  const o = await nav.onglet(390, 844), { toucher, aller, ecrire, propre, vider } = outils(o);
  try {
    await vider();
    await aller('/espace/avis'); await toucher('Awa'); await toucher('Modifier'); await o.jusqua(`document.querySelector('.tir textarea')`);
    assert.equal(await o.lire(`document.querySelectorAll('[name=daccord]').length`), 0, 'sans nouveau texte, pas de question');
    await ecrire('texte', 'Très bons poulets.'); await o.jusqua(`document.querySelector('[name=daccord]')`); await propre(390);
    assert.match(await o.lire<string>(`document.querySelector('.tir .choix').innerText`), /Le client est d’accord avec ce texte\s\?/);
    await toucher('Enregistrer'); await o.jusqua(`document.querySelector('.tir .err').textContent`);
    assert.deepEqual(envois(), []);
    await o.lire(`document.querySelector('[name=daccord][value=non]').click()`); await o.jusqua(`document.querySelector('.tir .avertit')`);
    reponses['/api/espace/avis'] = { avis: [{ ...AVIS, texte: 'Très bons poulets.', textePremier: AVIS.texte, modifieLe: LA, publie: false, accord: false }], aDemander: [] };
    await toucher('Enregistrer'); await o.jusqua(`document.querySelector('.tir blockquote')`);
    assert.deepEqual(envois(), [['PATCH /avis/4', { genre: 'PARTICULIER', zone: 'Pikine', nom: 'Awa', texte: 'Très bons poulets.', accordTexte: false }]]);
    await toucher('Ses premiers mots');
    assert.match(await o.lire<string>(`document.querySelector('.tir details').innerText`), /Tres bon poulets\.[\s\S]*Vous seul voyez cette version/);
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); }
});

test('le client : sa demande commencée revient, et sa page se met à jour toute seule', { skip: sauter }, async () => {
  const pub = (id: number, stock: number): OffrePublique => ({ id, typeId: 7, nomFr: 'Poulet Sussex', nomWo: 'Sussex bi', zone: 'Keur Massar', poids: null, stock, stockReference: 60, photoUrl: null, photoIllustration: false, ageSemaines: null, sexe: null, disponibleLe: null, stockVerifieLe: LA });
  const accueil: Accueil = { disponibles: 60, whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: ['WAVE'], types: [{ id: 7, nomFr: 'Poulet Sussex', nomWo: 'Sussex bi', descriptionFr: 'Blanc et tendre.', descriptionWo: null, photoUrl: '/images/vivant.webp', rare: true }], fete: null, vocalUrl: null, vocalTexteFr: null, vocalTexteWo: null, experience: null, photoUrl: null, visageUrl: null, photoTravailUrl: null, photoLivraisonUrl: null, avis: [] };
  const r: Record<string, unknown> = { '/api/public/accueil': accueil, '/api/public/offres': [pub(1, 60)], '/api/public/version': { version: 'a' }, '/api/public/commandes': { reference: 'VL-0009', message: 'Bonjour', lienWhatsApp: 'https://wa.me/221774836390' } };
  const s = await servir(r), o = await nav.onglet(390, 844), { toucher, ecrire } = outils(o);
  const aller = async (page: string) => { await o.cmd('Page.navigate', { url: `${s.adresse}${page}` }); await o.jusqua(`document.querySelector('.agir .btn, .ligne')`); };
  const regarder = () => o.lire(`document.dispatchEvent(new Event('visibilitychange'))`);
  try {
    await aller('/offre/1');
    assert.match(await o.lire<string>(`document.querySelector('.fiche').innerText`), /Photo d’illustration[\s\S]*Rare[\s\S]*Poulet Sussex[\s\S]*Blanc et tendre\./);
    // Babacar change le stock : la page ouverte suit, sans rechargement ni choix perdu.
    await o.lire(`window.memePage=true`); await regarder(); await o.attendre(300);
    assert.equal(s.recus.filter((x) => x.chemin === '/api/public/offres').length, 1, 'rien de neuf : la base n’est pas relue');
    r['/api/public/offres'] = [pub(1, 41)]; r['/api/public/version'] = { version: 'b' };
    await regarder(); await o.jusqua(`document.querySelector('.stk').textContent.startsWith('41')`);
    assert.equal(await o.lire(`window.memePage`), true);
    // Une demande sans offre choisie, commencée puis rechargée.
    r['/api/public/offres'] = []; r['/api/public/version'] = { version: 'c' };
    const libre = async () => { await o.cmd('Page.navigate', { url: `${s.adresse}/` }); await o.jusqua(`document.querySelector('.gros .btn')?.textContent.startsWith('Demander')`); await o.lire(`document.querySelector('.gros .btn').click()`); await o.jusqua(`document.querySelector('dialog[open] form')`); };
    await libre();
    assert.equal(await o.lire(`document.querySelectorAll('.deja').length`), 0);
    await o.lire(`document.querySelectorAll('dialog .types button')[1].click()`); await o.lire(`[...document.querySelectorAll('dialog .vite button')].find(b=>b.textContent==='5').click()`); await o.lire(`document.querySelectorAll('dialog .choix button')[1].click()`); await ecrire('nom', 'Awa'); await o.attendre(100);
    assert.match(await o.lire<string>(`document.querySelector('dialog form').innerText`), /Blanc et tendre\./);
    await libre(); await o.jusqua(`document.querySelector('.deja')`);
    assert.match(await o.lire<string>(`document.querySelector('.deja').innerText`), /Vous aviez commencé\s: 5 × Poulet Sussex, prêts à cuire\./);
    await toucher('Continuer'); await o.jusqua(`!document.querySelector('.deja')`);
    assert.deepEqual(await o.lire(`[document.querySelector('#f-q').value,document.querySelector('dialog .types [aria-pressed=true]').textContent,document.querySelector('dialog .choix [aria-pressed=true]').textContent.startsWith('Prêts'),document.querySelector('[name=nom]').value]`), ['5', 'Poulet Sussex', true, 'Awa']);
    // Envoyée : elle ne revient plus.
    await ecrire('telephone', '77 000 11 22'); await ecrire('lieu', 'Yoff'); await o.lire(`window.open=()=>null`); await o.lire(`document.querySelector('dialog .envoyer').click()`); await o.jusqua(`document.querySelector('.merci a.btn')`);
    await libre();
    assert.deepEqual([await o.lire(`document.querySelectorAll('.deja').length`), await o.lire(`localStorage.getItem('vl-encours')`)], [0, null]);
    assert.deepEqual(o.erreurs, []);
  } finally { s.fermer(); await o.fermer(); }
});

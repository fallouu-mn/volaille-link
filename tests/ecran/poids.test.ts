import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Accueil, OffrePublique } from '../../partage/modeles.ts';
import { CHROME, ouvrirNavigateur, servir } from './navigateur.ts';

// Le client : lots regroupés, filtre par poids, et le poids choisi sur la fiche jusqu'au message WhatsApp. Des réponses d'essai : ni base, ni internet.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : le choix du poids n’est pas contrôlé';
const LA = new Date().toISOString();
const lot = (id: number, plus: Partial<OffrePublique> = {}): OffrePublique => ({ id, typeId: 1, nomFr: 'Poulet de chair', nomWo: 'Ginaaru yàpp', zone: 'Keur Massar', poids: '1,5 à 1,8 kg', stock: 40, stockReference: 40, photoUrl: null, photoIllustration: false, ageSemaines: 7, sexe: null, disponibleLe: null, stockVerifieLe: LA, ...plus });
const LOTS = [lot(1), lot(2, { stock: 25 }), lot(3, { poids: '2 à 2,3 kg', stock: 30, sexe: 'COQ', ageSemaines: 9 }), lot(4, { poids: '3 kg', stock: 0 }), lot(5, { typeId: 2, nomFr: 'Poulet du pays', nomWo: 'Ginaaru réew mi', zone: 'Rufisque', poids: '1 à 1,2 kg', stock: 12 }),
  lot(6, { disponibleLe: '2030-01-10', stock: 100 }), lot(7, { disponibleLe: '2030-01-10', poids: '2 à 2,3 kg', stock: 50 })];
const type = (id: number, nomFr: string) => ({ id, nomFr, nomWo: nomFr, descriptionFr: null, descriptionWo: null, photoUrl: null, rare: false });
const ACCUEIL: Accueil = { disponibles: 107, whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: ['WAVE'], types: [type(1, 'Poulet de chair'), type(2, 'Poulet du pays')], fete: null, vocalUrl: null, vocalTexteFr: null, vocalTexteWo: null, experience: null, photoUrl: null, visageUrl: null, photoTravailUrl: null, photoLivraisonUrl: null, avis: [] };

let nav: Awaited<ReturnType<typeof ouvrirNavigateur>>;
before(async () => { if (!sauter) nav = await ouvrirNavigateur(); });
after(async () => { await nav?.fermer(); });

for (const l of [320, 1280]) test(`sans poids : la fiche, la commande et le message, ${l} px`, { skip: sauter }, async () => {
  const s = await servir({ '/api/public/accueil': ACCUEIL, '/api/public/offres': [lot(1, { poids: null }), lot(2, { zone: 'Rufisque' }), lot(3, { typeId: 2, poids: '3 kg' })], '/api/public/version': { version: 'a' }, '/api/public/commandes': { reference: 'VL-0009', message: 'Bonjour', lienWhatsApp: 'https://wa.me/221774836390' } }), o = await nav.onglet(l, 800);
  const texte = (q: string) => o.lire<string>(`document.querySelector('${q}').innerText.replace(/\\u2060/g,'').replace(/\\s+/g,' ')`);
  try {
    await o.cmd('Storage.clearDataForOrigin', { origin: s.adresse, storageTypes: 'local_storage' }); await o.cmd('Page.navigate', { url: `${s.adresse}/poulets` }); await o.jusqua(`document.querySelectorAll('a.ligne').length===3`);
    assert.match(await texte('a.ligne'), /Poulet de chair Keur Massar,? ?Poids à demander à Babacar/); await o.lire(`document.querySelector('a.ligne').click()`); await o.jusqua(`document.querySelector('.poids-dem')`); await o.attendre(700);
    assert.equal(await texte('.poids-dem'), 'Poids à demander à Babacar'); assert.equal(await o.lire('document.documentElement.scrollWidth<=innerWidth'), true);
    await o.lire(`document.querySelector('.agir .btn').click()`); await o.jusqua(`document.querySelector('dialog[open] .bulle')`);
    assert.match(await texte('dialog .choisi'), /Poids à demander à Babacar/); assert.doesNotMatch(await o.lire<string>(`document.querySelector('dialog .bulle').textContent`), /Poids|null|undefined/);
    for (const [nom, v] of Object.entries({ nom: 'Awa', telephone: '77 000 11 22', lieu: 'Yoff' })) await o.lire(`(()=>{const e=document.querySelector('dialog [name=${nom}]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'${v}');e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
    await o.lire(`window.open=()=>null`); await o.lire(`document.querySelector('dialog .envoyer').click()`); await o.jusqua(`document.querySelector('.merci a.btn')`); assert.equal(JSON.parse(s.recus.find((r) => r.methode === 'POST')!.corps).offreId, 1);
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); s.fermer(); }
});

for (const [l, h] of [[320, 640], [390, 844], [1280, 800]] as const) test(`du filtre au message : le client choisit son poids, ${l} px`, { skip: sauter }, async () => {
  const s = await servir({ '/api/public/accueil': ACCUEIL, '/api/public/offres': LOTS, '/api/public/version': { version: 'a' }, '/api/public/commandes': { reference: 'VL-0009', message: 'Bonjour', lienWhatsApp: 'https://wa.me/221774836390' } }), o = await nav.onglet(l, h);
  const lignes = () => o.lire<string[]>(`[...document.querySelectorAll('a.ligne')].map(a=>a.getAttribute('href')+' '+[...a.querySelectorAll('.z:last-of-type')].at(-1).textContent.replace(/\\u2060/g,'').replace(/\\s/g,' ')+' '+a.querySelector('.num')?.textContent)`);
  const filtrer = async (nom: string, v: string) => { await o.lire(`(()=>{const e=document.querySelector('.filtres [name=${nom}]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,'${v}');e.dispatchEvent(new Event('change',{bubbles:true}))})()`); await o.attendre(60); };
  /** Rien ne dépasse, et tout se touche. */
  const propre = async () => assert.deepEqual(await o.lire(`[document.documentElement.scrollWidth<=innerWidth,[...document.querySelectorAll('.filtres select,.puces button,.poids-c button')].filter(b=>{const r=b.getBoundingClientRect();return r.height<43.5||b.closest('.poids-c')&&b.scrollWidth>b.clientWidth}).map(b=>b.textContent)]`), [true, []], `${l} px`);
  try {
    await o.cmd('Storage.clearDataForOrigin', { origin: s.adresse, storageTypes: 'local_storage' });
    await o.cmd('Page.navigate', { url: `${s.adresse}/poulets` }); await o.jusqua(`document.querySelector('a.ligne')`); await o.attendre(700); await propre();
    assert.deepEqual(await lignes(), ['/offre/1 1,5 – 1,8 kg ou 2 – 2,3 kg 95', '/offre/5 1 – 1,2 kg 12', '/offre/6 1,5 – 1,8 kg ou 2 – 2,3 kg 150']);
    assert.deepEqual(await o.lire(`[...document.querySelector('.filtres [name=poids]').options].map(x=>x.textContent)`), ['Tous les poids', 'Moins de 1,5 kg', '1,5 – 2 kg', '2 kg et plus']);
    await filtrer('poids', '2'); assert.deepEqual(await lignes(), ['/offre/3 2 – 2,3 kg 30', '/offre/7 2 – 2,3 kg 50'], 'seulement ce poids, compté seul');
    await filtrer('quantite', '50'); assert.deepEqual(await lignes(), ['/offre/7 2 – 2,3 kg 50']); await filtrer('quantite', '0'); await filtrer('poids', '-1');
    // La fiche : le poids change, la page ne remonte pas et le nombre choisi reste.
    await o.lire(`document.querySelector('a.ligne').click()`); await o.jusqua(`document.querySelector('.poids-c')`); await o.attendre(700); await propre();
    const etat = () => o.lire(`[location.pathname,document.querySelector('.poids-c [aria-pressed=true]').textContent.replace(/\\u2060/g,'').replace(/\\s/g,' '),document.querySelector('.stk').textContent.replace(/\\u2060/g,'').replace(/\\s/g,' '),document.querySelector('#q').value]`);
    const ecrire = async (v: string) => { await o.lire(`(()=>{const e=document.querySelector('#q');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'${v}');e.dispatchEvent(new Event('input',{bubbles:true}))})()`); await o.attendre(60); };
    assert.deepEqual(await etat(), ['/offre/1', '1,5 – 1,8 kg65 poulets', '65 poulets', '1']);
    await ecrire('28'); await o.lire(`document.querySelector('.poids-c').scrollIntoView({block:'center',behavior:'instant'})`); await o.attendre(100);
    const avant = await o.lire<number>('scrollY'), pages = await o.lire<number>('history.length');
    await o.lire(`document.querySelectorAll('.poids-c button')[1].click()`); await o.attendre(900);
    assert.deepEqual(await etat(), ['/offre/3', '2 – 2,3 kg30 poulets', '30 poulets', '28']);
    assert.ok(Math.abs(await o.lire<number>('scrollY') - avant) < 90, 'la page ne remonte pas'); assert.equal(await o.lire('history.length'), pages, '« Retour » ne repasse pas par chaque poids');
    assert.match(await o.lire<string>(`document.querySelector('.fiche .d').innerText`), /9 semaines[\s\S]*Coqs/);
    // Un poids épuisé : « Prévenez-moi », et les autres restent à choisir.
    await o.lire(`document.querySelectorAll('.poids-c button')[2].click()`); await o.attendre(200);
    assert.match(await o.lire<string>(`document.querySelector('.agir .btn').textContent`), /^Prévenez-\u2060?moi$/);
    // Rechargée, l'adresse rouvre le bon poids. Chez deux éleveurs, la demande va au lot qui suffit.
    await o.lire(`document.querySelectorAll('.poids-c button')[0].click()`); await o.attendre(200); await o.cmd('Page.reload'); await o.jusqua(`document.querySelector('.poids-c [aria-pressed=true]')?.textContent.startsWith('1,5')`);
    await ecrire('20'); await o.lire(`document.querySelector('.agir .btn').click()`); await o.jusqua(`document.querySelector('dialog[open] form')`);
    assert.match(await o.lire<string>(`document.querySelector('dialog .choisi').innerText.replace(/\\u2060/g,'').replace(/\\s+/g,' ')`), /Poulet de chair Vivants 1,5 – 1,8 kg Keur Massar 20 poulets/);
    assert.match(await o.lire<string>(`document.querySelector('dialog').textContent`), /Poids : 1,5 à 1,8 kg/, 'le message le dit à Babacar');
    for (const [nom, v] of Object.entries({ nom: 'Awa', telephone: '77 000 11 22', lieu: 'Yoff' })) await o.lire(`(()=>{const e=document.querySelector('dialog [name=${nom}]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'${v}');e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
    await o.lire(`window.open=()=>null`); await o.lire(`document.querySelector('dialog .envoyer').click()`); await o.jusqua(`document.querySelector('.merci a.btn')`);
    const envoi = JSON.parse(s.recus.find((r) => r.methode === 'POST')!.corps) as { offreId: number; quantite: number };
    assert.deepEqual([envoi.offreId, envoi.quantite], [2, 20], 'le lot de 25 suffit : le plus grand reste entier');
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); s.fermer(); }
});

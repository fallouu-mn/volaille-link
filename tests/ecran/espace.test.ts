import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { AvisADemander, ClientAPrevenir, CommandeEspace, OffreEspace, OffrePossible } from '../../partage/modeles.ts';
import type { Statut } from '../../partage/metier.ts';
import { CHROME, ouvrirNavigateur, servir } from './navigateur.ts';

// L'espace de Babacar dans un vrai navigateur, avec des réponses d'essai : ni base, ni internet.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : l’espace n’est pas contrôlé';
const LA = new Date().toISOString();
const offre: OffreEspace = { id: 1, typeId: 1, nomType: 'Poulet de chair', eleveurId: 1, nomEleveur: 'Modou', zone: 'Keur Massar', eleveurActif: true, poids: null, stock: 60, stockReference: 60, prixEleveur: 3000, prixVente: 3500, photoUrl: null, photoIllustration: false, visible: true,
  disponibleLe: null, stockVerifieLe: LA, exemple: false, demandes: 0, gardes: 0, reservations: 0, compteLe: null, prevus: null, arrives: null, attentes: 2, enVente: true };
const attend = (id: number, nom: string, telephone: string): ClientAPrevenir => ({ id, nom, telephone, langue: 'fr', demandeLe: LA, prevenuLe: null, message: `Bonjour ${nom}` });
const livree: AvisADemander = { commandeId: 5, reference: 'VL-0005', nom: 'Awa', genre: 'PARTICULIER', telephone: '+221770001122', quantite: 1, region: 'DAKAR', livreeLe: LA, demandeLe: null, message: 'Bonjour Awa' };
const COMMANDE: CommandeEspace = { id: 1, reference: 'VL-0001', clientId: 1, nom: 'Awa', nomClient: 'Awa', telephone: '+221770001122', genre: 'PARTICULIER', origine: 'SITE', exemple: false, typeId: 1, nomType: 'Poulet de chair', quantite: 10, pretACuire: false, occasion: 'ANNIVERSAIRE',
    lieu: 'Yoff', region: 'DAKAR', dateSouhaitee: null, arrivageLe: null, statut: 'NOUVELLE', prixVente: 3500, livraisonClient: 0, livraisonOfferte: false, fraisTransport: 0, seuilAvance: 50, creeLe: LA, confirmeeLe: null, livreeLe: null, annuleeLe: null, reserveeSurId: null, version: 1,
    parts: [], sommes: [], reglements: [], total: 35000, coutEleveurs: 0, marge: 35000, avance: 0, quantiteRepartie: 0, repartitionComplete: false, recu: 0, reste: 35000, avanceManquante: 0, aRegler: 0 };
const REPONSES = { '/api/moi': { ok: true }, '/api/espace/offres': [offre], '/api/espace/eleveurs': [], '/api/espace/types': [], '/api/espace/photos': { disponibles: false }, '/api/espace/reglages': { whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: [] },
  '/api/espace/aujourdhui': { demandes: [], aLivrer: [], aRegler: [], enAttente: [], aConfirmer: [], gagneCeMois: 0, resteAEncaisser: 0 },
  '/api/espace/offres/1/attentes': [attend(7, 'Awa Ndiaye', '+221771112233'), attend(8, 'Hôtel du Lac', '+221338112233')], '/api/espace/attentes/7/prevenir': { action: 3 }, '/api/espace/avis': { avis: [], aDemander: [livree] } };

let nav: Awaited<ReturnType<typeof ouvrirNavigateur>>, site: Awaited<ReturnType<typeof servir>>;
before(async () => { if (!sauter) [nav, site] = await Promise.all([ouvrirNavigateur(), servir(REPONSES)]); });
after(async () => { site?.fermer(); await nav?.fermer(); });
const SANS_LIEN = `document.addEventListener('click',e=>{if(e.target.closest('a[target]'))e.preventDefault()},true)`;

test('« J’ai fini » ferme seulement la liste ; « Écrire » note un seul client, et « Annuler » reste dans le panneau', { skip: sauter }, async () => {
  for (const [l, h] of [[390, 844], [1280, 800]] as const) {
    const o = await nav.onglet(l, h), notes = () => site.recus.filter((r) => /\/attentes\/\d+\/prevenir$/.test(r.chemin));
    const ouvrir = async () => { await o.lire(`[...document.querySelectorAll('.act button')].find(b=>b.textContent==='Prévenir').click()`); await o.jusqua(`document.querySelectorAll('.tir .attendu').length===2`); };
    site.recus.length = 0;
    await o.cmd('Page.navigate', { url: `${site.adresse}/espace` });
    await o.jusqua(`[...document.querySelectorAll('h2')].some(x=>x.textContent==='Clients à prévenir')`);
    // Rien à faire ailleurs : une ligne par partie, et ce qui demande un geste est au-dessus.
    assert.deepEqual(await o.lire(`[...document.querySelectorAll('.calme li')].map(x=>x.textContent)`), ['Toutes les demandes ont une réponse.', 'Aucune livraison prévue aujourd’hui.', 'Tous les stocks sont vérifiés.']);
    assert.ok(await o.lire(`document.querySelector('.bloc .act').getBoundingClientRect().top<document.querySelector('.calme').getBoundingClientRect().top`));
    await o.lire(SANS_LIEN); await ouvrir();
    await o.lire(`[...document.querySelectorAll('.tir .sec button')].find(b=>b.textContent==='J’ai fini').click()`);
    await o.jusqua(`!document.querySelector('.tir')`); await o.attendre(150);
    assert.deepEqual(site.recus.filter((r) => r.methode !== 'GET'), [], 'fermer la liste ne note personne');
    await ouvrir(); await o.lire(`document.querySelector('.tir .attendu a').click()`); await o.jusqua(`document.querySelector('.tir .toast.la button')`); await o.attendre(600);
    assert.deepEqual(notes().map((r) => r.chemin), ['/api/espace/attentes/7/prevenir'], 'seulement celui à qui Babacar écrit');
    assert.ok(await o.lire(`(()=>{const p=document.querySelector('.tir').getBoundingClientRect(),t=document.querySelector('.toast').getBoundingClientRect(),b=[...document.querySelectorAll('.tir .sec button')].at(-1).getBoundingClientRect();return t.left>=p.left&&t.right<=p.right&&t.top>=p.top&&t.bottom<=Math.min(p.bottom,innerHeight)&&b.bottom<=t.top})()`), `le bandeau dépasse du panneau ou cache un bouton, ${l} px`);
    assert.deepEqual(o.erreurs, []);
  }
});

test('un nouvel avis : les deux accords sont éteints, et sans accord il est gardé sans être publié', { skip: sauter }, async () => {
  const o = await nav.onglet(390, 844);
  site.recus.length = 0;
  await o.cmd('Page.navigate', { url: `${site.adresse}/espace/avis` });
  const ouvrir = async () => { await o.jusqua(`document.querySelector('.act button')`); await o.lire(`document.querySelector('.act button').click()`); await o.jusqua(`document.querySelector('.tir textarea')`); };
  const etat = () => o.lire<unknown>(`[document.querySelector('.tir form .btn').textContent,...[...document.querySelectorAll('.tir .co input')].map(x=>[x.checked,x.disabled])]`), toucher = (n: number) => o.lire(`document.querySelectorAll('.tir .co input')[${n}].click()`);
  await ouvrir();
  assert.deepEqual(await etat(), ['Garder sans publier', [false, false], [false, true]]);
  await toucher(0); await toucher(1);
  assert.deepEqual(await etat(), ['Mettre sur le site', [true, false], [true, false]]);
  await toucher(0);
  assert.deepEqual(await etat(), ['Garder sans publier', [false, false], [false, true]], 'sans le premier accord, le deuxième tombe aussi');
  await toucher(0); await o.lire(`document.querySelector('.tir .ft button').click()`); await ouvrir();
  assert.deepEqual(await etat(), ['Garder sans publier', [false, false], [false, true]], 'le choix d’avant ne reste pas');
  await o.lire(`document.querySelector('.tir textarea').value='Très bons.';document.querySelector('.tir form .btn').click()`); await o.jusqua(`!document.querySelector('.tir')`);
  const [envoi] = site.recus.filter((r) => r.methode === 'POST').map((r) => JSON.parse(r.corps));
  assert.deepEqual([envoi.accord, envoi.accordNom, envoi.texte], [false, false, 'Très bons.']);
});

test('l’occasion choisie sur le site se lit dans « Aujourd’hui » et dans la commande', { skip: sauter }, async () => {
  const s = await servir({ ...REPONSES, '/api/espace/aujourdhui': { ...REPONSES['/api/espace/aujourdhui'], demandes: [COMMANDE] }, '/api/espace/commandes/1': { commande: COMMANDE, offres: [], arrivage: null } });
  try {
    const o = await nav.onglet(390, 844);
    await o.cmd('Page.navigate', { url: `${s.adresse}/espace` });
    await o.jusqua(`document.querySelector('.une')`);
    assert.match(await o.lire<string>(`document.querySelector('.une').innerText`), /10 × Poulet de chair[\s\S]*Occasion : anniversaire/);
    await o.lire(`document.querySelector('.une .btn').click()`); await o.jusqua(`document.querySelector('.tete-c')`);
    assert.match(await o.lire<string>(`document.querySelector('.tete-c').parentElement.innerText`), /particulier\nOccasion : anniversaire/);
    assert.deepEqual(o.erreurs, []);
  } finally { s.fermer(); }
});

test('la vibration : une fois quand une commande est confirmée ou une somme notée, jamais autrement, et rien ne casse sans elle', { skip: sauter }, async () => {
  const de = (statut: Statut, plus: Partial<CommandeEspace> = {}): CommandeEspace => ({ ...COMMANDE, statut, version: COMMANDE.version + 1, ...plus });
  const essayer = async (depart: CommandeEspace, chemin: string, arrivee: CommandeEspace, gestes: readonly string[], { prepare = '', calme = false, offres = [] }: { prepare?: string; calme?: boolean; offres?: OffrePossible[] } = {}): Promise<unknown> => {
    const s = await servir({ ...REPONSES, '/api/espace/reglages': { ...REPONSES['/api/espace/reglages'], moyensPaiement: ['WAVE'] }, '/api/espace/aujourdhui': { ...REPONSES['/api/espace/aujourdhui'], demandes: [depart] }, '/api/espace/commandes/1': { commande: depart, offres, arrivage: null }, [`/api/espace/commandes/1/${chemin}`]: { action: 9, commande: arrivee, probleme: null } });
    try {
      const o = await nav.onglet(390, 844);
      if (calme) await o.cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `window.__v=[];Navigator.prototype.vibrate=function(x){window.__v.push(x);return true};${prepare}` });
      await o.cmd('Page.navigate', { url: `${s.adresse}/espace` });
      await o.jusqua(`document.querySelector('.une .btn')`); await o.lire(`document.querySelector('.une .btn').click()`); await o.jusqua(`document.querySelector('.tete-c')`);
      for (const g of gestes) { const b = `[...document.querySelectorAll('.tete-c~* button,.tete-c~button,.tete-c~* label,.tete-c~label')].find(b=>b.checkVisibility()&&!b.disabled&&b.textContent.includes(${JSON.stringify(g)}))`; await o.jusqua(b); await o.lire(`${b}.click()`); }
      for (let i = 0; i < 60 && !s.recus.some((r) => r.methode === 'POST'); i++) await o.attendre(50);
      assert.ok(s.recus.some((r) => r.chemin.endsWith(`/1/${chemin}`)), `${chemin} n’est pas parti`);
      await o.attendre(250);
      assert.deepEqual(o.erreurs, []);
      assert.ok(await o.lire(`Boolean(document.querySelector('.tete-c'))`));
      return await o.lire('window.__v');
    } finally { s.fermer(); }
  };
  const livree1 = de('LIVREE', { livreeLe: LA, prixVente: 3500 }), payee = de('TERMINEE', { livreeLe: LA, reste: 0, recu: 35000 }), confirmee = de('CONFIRMEE', { confirmeeLe: LA });
  // Avance reçue, il manquait des poulets : Babacar confirme lui-même.
  const part = { offreId: 1, quantite: 10, prixEleveur: 3000, eleveurId: 1, nomEleveur: 'Modou', zone: 'Keur Massar', typeId: 1, nomType: 'Poulet de chair' }, attendue = de('AVANCE_ATTENDUE', { parts: [part], repartitionComplete: true, quantiteRepartie: 10, recu: 17500, reste: 17500 });
  const SOMME = ['J’ai reçu le reste', 'Wave', 'Noter'];
  const [somme, confirmer, livrer, sans, calme] = await Promise.all([
    essayer(livree1, 'encaisser', payee, SOMME), essayer(attendue, 'confirmer', confirmee, ['Confirmer la commande', 'Oui, confirmer'], { offres: [{ ...part, stock: 60, prixVente: 3500 }] }), essayer(confirmee, 'livrer', de('LIVREE', { livreeLe: LA }), ['C’est livré']),
    essayer(livree1, 'encaisser', payee, SOMME, { prepare: 'delete Navigator.prototype.vibrate;window.__v=[];' }), essayer(livree1, 'encaisser', payee, SOMME, { calme: true })]);
  assert.deepEqual([somme, confirmer, livrer, sans, calme], [[40], [40], [], [], []]);
});

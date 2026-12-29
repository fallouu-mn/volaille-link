import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { DEFAUT } from '../../partage/babacar.ts';
import { plusJours } from '../../partage/metier.ts';
import type { AvisADemander, ClientAPrevenir, CodeFete, CommandeEspace, FeteEspace, OffreEspace, OffrePossible } from '../../partage/modeles.ts';
import { jourDakar, type Statut } from '../../partage/metier.ts';
import sharp from 'sharp';
import { CHROME, ouvrirNavigateur, servir, type Onglet } from './navigateur.ts';

// L'espace de Babacar dans un vrai navigateur, avec des réponses d'essai : ni base, ni internet.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : l’espace n’est pas contrôlé';
const LA = new Date().toISOString();
const offre: OffreEspace = { id: 1, typeId: 1, nomType: 'Poulet de chair', eleveurId: 1, nomEleveur: 'Modou', zone: 'Keur Massar', eleveurActif: true, poids: null, stock: 60, stockReference: 60, prixEleveur: 3000, prixVente: 3500, photoUrl: null, photoIllustration: false, ageSemaines: null, sexe: null, note: null, visible: true,
  disponibleLe: null, stockVerifieLe: LA, exemple: false, demandes: 0, gardes: 0, reservations: 0, compteLe: null, prevus: null, arrives: null, attentes: 2, enVente: true };
const attend = (id: number, nom: string, telephone: string): ClientAPrevenir => ({ id, nom, telephone, langue: 'fr', demandeLe: LA, prevenuLe: null, message: `Bonjour ${nom}` });
const livree: AvisADemander = { commandeId: 5, reference: 'VL-0005', nom: 'Awa', genre: 'PARTICULIER', telephone: '+221770001122', quantite: 1, region: 'DAKAR', livreeLe: LA, demandeLe: null, message: 'Bonjour Awa' };
const COMMANDE: CommandeEspace = { id: 1, reference: 'VL-0001', clientId: 1, nom: 'Awa', nomClient: 'Awa', telephone: '+221770001122', genre: 'PARTICULIER', origine: 'SITE', exemple: false, typeId: 1, nomType: 'Poulet de chair', poids: null, quantite: 10, pretACuire: false, occasion: 'ANNIVERSAIRE',
    lieu: 'Yoff', region: 'DAKAR', dateSouhaitee: null, arrivageLe: null, statut: 'NOUVELLE', prixVente: 3500, livraisonClient: 0, livraisonOfferte: false, fraisTransport: 0, seuilAvance: 50, creeLe: LA, confirmeeLe: null, livreeLe: null, annuleeLe: null, reserveeSurId: null, version: 1,
    parts: [], sommes: [], reglements: [], total: 35000, coutEleveurs: 0, marge: 35000, avance: 0, quantiteRepartie: 0, repartitionComplete: false, recu: 0, reste: 35000, avanceManquante: 0, aRegler: 0 };
const REPONSES = { '/api/moi': { ok: true }, '/api/espace/offres': [offre], '/api/espace/eleveurs': [], '/api/espace/types': [], '/api/espace/photos': { disponibles: false }, '/api/espace/reglages': { whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: [], adresseSite: null, rappelA: '07:30', cleNotifications: null }, '/api/espace/notifications': { appareils: 0 },
  '/api/espace/aujourdhui': { demandes: [], aLivrer: [], aRegler: [], enAttente: [], aConfirmer: [], gagneCeMois: 0, pouletsCeMois: 0, semaine: [], gagneAvant: 0, fetes: [], feteActive: null, resteAEncaisser: 0, dettes: [], reserves: [] },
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
  await toucher(0); await o.lire(`document.querySelector('.tir .ft button').click()`); await o.jusqua(`document.querySelector('.act button')`); await o.lire(`document.querySelector('.act button').click()`); await o.jusqua(`document.querySelector('.commence .link')`); await o.lire(`document.querySelector('.commence .link').click()`); await o.jusqua(`document.querySelector('.tir textarea')`);
  assert.deepEqual(await etat(), ['Garder sans publier', [false, false], [false, true]], '« Recommencer » : le choix d’avant ne reste pas');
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
    assert.match(await o.lire<string>(`document.querySelector('.une').innerText`), /^1 client attend votre prix/);
    assert.match(await o.lire<string>(`document.querySelector('.tb .li').innerText`), /^Awa\s+Un anniversaire\s+10 poulets de chair, vivants, /);
    await o.lire(`document.querySelector('.une .btn').click()`); await o.jusqua(`document.querySelector('.tete-c')`);
    assert.match(await o.lire<string>(`document.querySelector('.tete-c').parentElement.innerText`), /pour la maison\nOccasion : anniversaire/);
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
  const part = { offreId: 1, quantite: 10, prixEleveur: 3000, eleveurId: 1, nomEleveur: 'Modou', zone: 'Keur Massar', typeId: 1, nomType: 'Poulet de chair', poids: null }, attendue = de('AVANCE_ATTENDUE', { parts: [part], repartitionComplete: true, quantiteRepartie: 10, recu: 17500, reste: 17500 });
  const SOMME = ['J’ai reçu le reste', 'Wave', 'Noter'];
  const [somme, confirmer, livrer, sans, calme] = await Promise.all([
    essayer(livree1, 'encaisser', payee, SOMME), essayer(attendue, 'confirmer', confirmee, ['Confirmer la commande', 'Oui, confirmer'], { offres: [{ ...part, stock: 60, prixVente: 3500 }] }), essayer({ ...confirmee, fraisTransport: 2000 }, 'livrer', de('LIVREE', { livreeLe: LA }), ['C’est livré']),
    essayer(livree1, 'encaisser', payee, SOMME, { prepare: 'delete Navigator.prototype.vibrate;window.__v=[];' }), essayer(livree1, 'encaisser', payee, SOMME, { calme: true })]);
  assert.deepEqual([somme, confirmer, livrer, sans, calme], [[40], [40], [], [], []]);
});

/** Met un fichier dans un champ, comme si Babacar l'avait choisi. */
const donner = (o: Onglet, quoi: string, octets: Buffer, nom: string, type: string) => o.lire(`(()=>{const c=document.querySelector(${JSON.stringify(quoi)}),d=new DataTransfer();d.items.add(new File([Uint8Array.from(atob('${octets.toString('base64')}'),x=>x.charCodeAt(0))],'${nom}',{type:'${type}'}));c.files=d.files;c.dispatchEvent(new Event('change',{bubbles:true}))})()`);
const bouton = (texte: string) => `[...document.querySelectorAll('button')].find(b=>b.checkVisibility()&&(b.ariaLabel??b.textContent)===${JSON.stringify(texte)})`;
const VIDE = { photoUrl: null, photoTravailUrl: null, photoLivraisonUrl: null, vocal: null, depuis: null };

test('photo de Babacar : l’aperçu et le rappel avant de publier, et c’est la partie cadrée qui part', { skip: sauter }, async () => {
  // Quatre bandes de couleur : on reconnaît la partie gardée.
  const bandes = await sharp({ create: { width: 800, height: 400, channels: 3, background: '#ff0000' } }).composite((['#ff0000', '#00ff00', '#0000ff', '#ffffff'] as const).map((background, i) => ({ input: { create: { width: 200, height: 400, channels: 3 as const, background } }, left: i * 200, top: 0 }))).jpeg({ quality: 95 }).toBuffer();
  const url = 'https://res.cloudinary.com/nuage/image/upload/v1/volaille-link/a.jpg';
  for (const [l, h] of [[390, 844], [1280, 800]] as const) {
    const s = await servir({ ...REPONSES, '/api/espace/photos': { disponibles: true, photoUrl: url }, '/api/espace/babacar': { ...VIDE, action: 4 } });
    try {
      const o = await nav.onglet(l, h), envois = () => s.recus.filter((r) => r.methode !== 'GET').map((r) => r.chemin);
      await o.cmd('Page.navigate', { url: `${s.adresse}/espace/reglages` });
      await o.jusqua(bouton('Ajouter la photo : En livraison'));
      assert.equal(await o.lire(`document.querySelectorAll('.vous img').length`), 0, 'aucun cadre vide');
      await o.lire(`${bouton('Ajouter la photo : En livraison')}.click()`); await o.jusqua(`document.querySelector('.tir input[type=file]')`);
      await donner(o, '.tir input[type=file]', bandes, 'p.jpg', 'image/jpeg'); await o.jusqua(`document.querySelector('.cadreur img')`);
      assert.match(await o.lire<string>(`document.querySelector('.tir').innerText`), /Aucun éleveur ne doit être reconnaissable\./);
      assert.deepEqual(envois(), [], 'rien ne part avant « Mettre sur le site »');
      const forme = await o.lire<number>(`(()=>{const b=document.querySelector('.cadreur').getBoundingClientRect();return b.width/b.height})()`);
      assert.ok(Math.abs(forme - 1) < 0.01);
      // Glisser loin vers la gauche : la photo s'arrête à son bord droit (bleu puis blanc).
      await o.attendre(500); // le panneau finit de monter
      const p = await o.lire<{ x: number; y: number }>(`(()=>{const e=document.querySelector('.cadreur');e.scrollIntoView({block:'center',behavior:'instant'});const b=e.getBoundingClientRect();return{x:b.x+b.width/2,y:b.y+b.height/2}})()`);
      for (const [type, x] of [['mousePressed', p.x], ['mouseMoved', p.x - 60], ['mouseMoved', 1], ['mouseReleased', 1]] as const) await o.cmd('Input.dispatchMouseEvent', { type, x, y: p.y, button: 'left', buttons: 1, clickCount: 1 });
      await o.lire(`(()=>{const f=window.fetch;window.fetch=async(u,q)=>{if(q?.body instanceof Blob)window.__envoi=await createImageBitmap(q.body);return f(u,q)}})()`);
      await o.attendre(80); await o.lire(`${bouton('Mettre sur le site')}.click()`); await o.jusqua(`!document.querySelector('.tir')`);
      const [taille, ...points] = await o.lire<number[][]>(`(()=>{const i=window.__envoi,c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);return[[i.width,i.height],...[.02,.25,.75,.98].map(x=>[...g.getImageData(i.width*x,i.height/2,1,1).data].map(v=>v>128?1:0))]})()`);
      assert.deepEqual(taille, [400, 400], 'jamais agrandie');
      assert.deepEqual(points.map((c) => c.slice(0, 3)), [[0, 0, 1], [0, 0, 1], [1, 1, 1], [1, 1, 1]], 'la partie choisie, sans bord vide');
      assert.deepEqual(envois(), ['/api/espace/photos', '/api/espace/babacar']);
      assert.deepEqual(JSON.parse(s.recus.find((r) => r.methode === 'PATCH')!.corps), { photoLivraisonUrl: url });
      assert.deepEqual(o.erreurs, []);
    } finally { s.fermer(); }
  }
});

test('vocal de Babacar : écouté avant d’être publié, avec son texte dans les deux langues, et jamais plus d’une minute', { skip: sauter }, async () => {
  /** Un vrai son WAV : silence de quelques secondes. */
  const wav = (secondes: number): Buffer => { const n = 8000 * secondes, t = Buffer.alloc(44); t.write('RIFF'); t.writeUInt32LE(36 + n, 4); t.write('WAVEfmt ', 8); t.writeUInt32LE(16, 16); t.writeUInt16LE(1, 20); t.writeUInt16LE(1, 22); t.writeUInt32LE(8000, 24); t.writeUInt32LE(8000, 28); t.writeUInt16LE(1, 32); t.writeUInt16LE(8, 34); t.write('data', 36); t.writeUInt32LE(n, 40); return Buffer.concat([t, Buffer.alloc(n, 128)]); };
  const url = 'https://res.cloudinary.com/nuage/video/upload/v1/volaille-link/a.mp3';
  const s = await servir({ ...REPONSES, '/api/espace/photos': { disponibles: true }, '/api/espace/babacar': { ...VIDE, action: 4 }, '/api/espace/vocal': { vocalUrl: url, duree: 3 } });
  try {
    const o = await nav.onglet(390, 844), dernier = () => o.lire<[string, boolean]>(`(()=>{const b=document.querySelector('.tir form .btn');return[b.textContent,b.disabled]})()`), envois = () => s.recus.filter((r) => r.methode !== 'GET').map((r) => r.chemin);
    await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `window.__joue=0;HTMLMediaElement.prototype.play=function(){window.__joue++;return Promise.resolve()}` });
    await o.cmd('Page.navigate', { url: `${s.adresse}/espace/reglages` });
    await o.jusqua(bouton('Ajouter le message vocal')); await o.lire(`${bouton('Ajouter le message vocal')}.click()`); await o.jusqua(`document.querySelector('.tir input[type=file]')`);
    await donner(o, '.tir input[type=file]', wav(62), 'long.wav', 'audio/wav');
    await o.jusqua(`/62 secondes/.test(document.querySelector('.tir [role=alert]').textContent)`);
    assert.deepEqual(envois(), [], 'un message trop long ne part pas');
    await donner(o, '.tir input[type=file]', wav(3), 'vocal.wav', 'audio/wav'); await o.jusqua(`document.querySelector('.tir audio')`);
    assert.deepEqual(await o.lire(`[document.querySelector('.tir audio').autoplay,document.querySelector('.tir audio').preload,window.__joue]`), [false, 'none', 0], 'il ne démarre pas tout seul');
    assert.match(await o.lire<string>(`document.querySelector('.tir').innerText`), /Aucun éleveur ne doit être reconnaissable\./);
    assert.deepEqual(await dernier(), ['Écoutez-le d’abord', true]);
    await o.lire(`document.querySelector('.tir audio').dispatchEvent(new Event('play'))`); await o.attendre(80);
    assert.deepEqual(await dernier(), ['Mettre sur le site', false]);
    await o.lire(`document.querySelector('.tir form .btn').click()`); await o.jusqua(`/français et en wolof/.test(document.querySelector('.tir [role=alert]').textContent)`);
    await o.lire(`document.querySelectorAll('.tir textarea').forEach((c,i)=>{Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(c,['Bonjour.','Salaam.'][i]);c.dispatchEvent(new Event('input',{bubbles:true}))})`); await o.attendre(80);
    await o.lire(`document.querySelector('.tir form .btn').click()`); await o.jusqua(`!document.querySelector('.tir')`);
    assert.deepEqual(envois(), ['/api/espace/vocal', '/api/espace/babacar']);
    assert.deepEqual(JSON.parse(s.recus.find((r) => r.methode === 'PATCH')!.corps), { vocal: { url, texteFr: 'Bonjour.', texteWo: 'Salaam.' } });
    assert.deepEqual(o.erreurs, []);
  } finally { s.fermer(); }
});

/** Note chaque mot écrit sur une image, et ouvre un écran de l'espace. */
const avecMots = async (l: number, h: number, url: string): Promise<Onglet> => {
  const o = await nav.onglet(l, h);
  await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `window.__mots=[];const f=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(t,...r){window.__mots.push([t,r[2]>=this.measureText(t).width]);return f.call(this,t,...r)}` });
  await o.cmd('Page.navigate', { url });
  return o;
};

test('partager une offre : une image prête, sans prix ni éleveur, et rien pour des poulets cachés', { skip: sauter }, async () => {
  const s = await servir({ ...REPONSES, '/api/espace/offres': [{ ...offre, nomType: 'Un type de poulet au nom vraiment très long, ajouté par Babacar', poids: '1,5 à 1,8 kg' }, { ...offre, id: 2, visible: false, enVente: false }] });
  try {
    await Promise.all(([[390, 844], [1280, 800]] as const).map(async ([l, h]) => {
      const o = await avecMots(l, h, `${s.adresse}/espace/stocks`);
      await o.jusqua(bouton('Partager'));
      assert.equal(await o.lire(`[...document.querySelectorAll('.stock .act button')].filter(b=>b.textContent==='Partager').length`), 1);
      await o.lire(`${bouton('Partager')}.click()`); await o.jusqua(`document.querySelector('.tir .image img')?.naturalWidth`);
      const v = await o.lire<{ taille: number[]; alt: string; mots: [string, boolean][]; nom: string; large: number }>(`(()=>{const i=document.querySelector('.tir .image img');return{taille:[i.naturalWidth,i.naturalHeight],alt:i.alt,mots:window.__mots,nom:document.querySelector('.tir a[download]').download,large:document.documentElement.scrollWidth-innerWidth}})()`);
      assert.deepEqual([v.taille, v.nom, v.large <= 0], [[1080, 1350], 'volaille-link-1.jpg', true]);
      assert.equal(await o.lire(`[...document.querySelectorAll('.tir svg')].filter(s=>!s.closest('button')&&s.checkVisibility()).length`), 0, 'le poulet est seulement dans l’image');
      assert.ok(v.mots.length >= 8 && v.mots.every(([, tient]) => tient), JSON.stringify(v.mots));
      assert.doesNotMatch(v.alt + JSON.stringify(v.mots), /Modou|3.?[05]00|\b500\b|CFA|prix/i);
      assert.deepEqual(o.erreurs, []);
    }));
  } finally { s.fermer(); }
});

test('le texte à partager : avec l’image si le téléphone le permet, sinon « Copier le texte »', { skip: sauter }, async () => {
  const ATTENDU = '60 poulets de chair, disponibles maintenant.\nKeur Massar.\n\nÉcrivez à Babacar sur WhatsApp :\nhttps://wa.me/221774836390';
  const s = await servir({ ...REPONSES, '/api/espace/offres': [offre] });
  // Trois téléphones : l'un prend l'image et le texte, l'autre l'image seule, le dernier (un ordinateur) ne partage rien.
  const essayer = async (prend: 'tout' | 'image' | 'rien') => {
    const o = await nav.onglet(390, 844);
    await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `window.__partages=[];window.__copies=[];Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.__copies.push(t)}}});
      Object.defineProperty(navigator,'canShare',{value:${prend === 'rien' ? 'undefined' : `d=>${prend === 'tout'}||!d.text`}});Object.defineProperty(navigator,'share',{value:async d=>{window.__partages.push([d.files.length,d.text??null])}})` });
    await o.cmd('Page.navigate', { url: `${s.adresse}/espace/stocks` });
    await o.jusqua(bouton('Partager')); await o.lire(`${bouton('Partager')}.click()`); await o.jusqua(`document.querySelector('.tir .image img')?.naturalWidth`);
    const copier = () => o.lire<boolean>(`Boolean(${bouton('Copier le texte')})`), avant = await copier(), dansTir = `[...document.querySelectorAll('.tir button')].find(b=>b.textContent==='Partager')`;
    assert.equal(await o.lire(`document.querySelector('.tir .texte').textContent`), ATTENDU);
    assert.equal(await o.lire(`Boolean(${dansTir})`), prend !== 'rien');
    if (prend !== 'rien') { await o.lire(`${dansTir}.click()`); await o.attendre(150); }
    const apres = await copier();
    await o.lire(`${bouton('Copier le texte')}.click()`); await o.attendre(100);
    assert.deepEqual(await o.lire('window.__copies'), [ATTENDU]);
    assert.deepEqual(o.erreurs, []);
    return { avant, apres, partages: await o.lire<unknown>('window.__partages') };
  };
  try {
    const [tout, image, rien] = await Promise.all((['tout', 'image', 'rien'] as const).map(essayer));
    // Après un partage, le bouton revient toujours : certaines applications jettent le texte sans le dire.
    assert.deepEqual(tout, { avant: false, apres: true, partages: [[1, ATTENDU]] });
    assert.deepEqual(image, { avant: true, apres: true, partages: [[1, null]] });
    assert.deepEqual(rien, { avant: true, apres: true, partages: [] });
  } finally { s.fermer(); }
});

test('la même heure au début et à la fin : l’espace demande avant d’enregistrer', { skip: sauter }, async () => {
  const s = await servir({ ...REPONSES, '/api/espace/reglages': { ...REPONSES['/api/espace/reglages'], heureFin: 20, action: 6 }, '/api/espace/babacar': VIDE, '/api/espace/fetes': [] });
  try {
    const o = await nav.onglet(390, 844), envois = () => s.recus.filter((r) => r.methode === 'PATCH').map((r) => JSON.parse(r.corps));
    const choisir = async (nom: string, h: number) => { await o.lire(`(()=>{const c=document.querySelector('select[aria-label=${nom}]');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(c,'${h}');c.dispatchEvent(new Event('change',{bubbles:true}))})()`); await o.attendre(120); };
    await o.cmd('Page.navigate', { url: `${s.adresse}/espace/reglages` });
    await o.jusqua(`document.querySelector('select[aria-label=Fin]')`);
    await choisir('Fin', 8);
    assert.match(await o.lire<string>(`document.querySelector('.sur').innerText`), /vraiment à toute heure \?[\s\S]*« Babacar répond à toute heure »/);
    assert.deepEqual([envois(), await o.lire(`document.querySelector('select[aria-label=Fin]').value`)], [[], '20'], 'rien ne part avant sa réponse');
    await o.lire(`document.querySelector('.sur .link').click()`); await o.attendre(100);
    assert.deepEqual([envois(), await o.lire(`Boolean(document.querySelector('.sur'))`)], [[], false], '« Non » garde les heures');
    await choisir('Fin', 8); await o.lire(`document.querySelector('.sur .btn').click()`); await o.attendre(150);
    assert.deepEqual(envois(), [{ heureFin: 8 }]);
    await choisir('Fin', 21);
    assert.deepEqual(envois().at(-1), { heureFin: 21 }, 'des heures ordinaires partent tout de suite');
    assert.deepEqual(o.erreurs, []);
  } finally { s.fermer(); }
});

test('la carte : elle attend l’adresse du site, puis elle la montre', { skip: sauter }, async () => {
  const lire = async (adresseSite: string | null) => {
    const s = await servir({ ...REPONSES, '/api/espace/reglages': { ...REPONSES['/api/espace/reglages'], adresseSite }, '/api/espace/babacar': VIDE, '/api/espace/fetes': [] });
    try {
      const o = await avecMots(390, 844, `${s.adresse}/espace/reglages`);
      await o.jusqua(bouton('Voir la carte'));
      const attendre = await o.lire<boolean>(`document.querySelector('.zone').innerText.includes('Attendez l’adresse du site avant d’imprimer beaucoup de cartes.')`);
      await o.lire(`${bouton('Voir la carte')}.click()`); await o.jusqua(`document.querySelector('.tir .image img')?.naturalWidth`);
      const mots = await o.lire<[string, boolean][]>('window.__mots');
      assert.ok(mots.every(([, tient]) => tient)); assert.deepEqual(o.erreurs, []);
      return { attendre, dedans: await o.lire(`Boolean(document.querySelector('.tir .avertit'))`), mots: mots.map(([m]) => m) };
    } finally { s.fermer(); }
  };
  const [sans, avec] = await Promise.all([lire(null), lire('https://exemple.sn')]);
  assert.deepEqual([sans.attendre, sans.dedans, avec.attendre, avec.dedans], [true, true, false, false]);
  for (const c of [sans, avec]) assert.ok(c.mots.includes('Poulets vivants ou prêts à cuire'));
  assert.deepEqual([sans.mots.includes('exemple.sn'), avec.mots.includes('exemple.sn')], [false, true]);
  assert.deepEqual([sans.mots.includes('m’écrire sur WhatsApp'), avec.mots.includes('voir les poulets')], [true, true]);
});

test('la carte à imprimer : dix cartes sur une seule feuille, et l’espace reste imprimable quand elle est fermée', { skip: sauter }, async () => {
  const s = await servir({ ...REPONSES, '/api/espace/babacar': VIDE, '/api/espace/fetes': [] });
  try {
    const o = await avecMots(390, 844, `${s.adresse}/espace/reglages`);
    await o.jusqua(bouton('Voir la carte')); await o.lire(`${bouton('Voir la carte')}.click()`); await o.jusqua(`document.querySelector('.tir .image img')?.naturalWidth`);
    assert.deepEqual(await o.lire(`(()=>{const i=document.querySelector('.tir .image img');return[i.naturalWidth,i.naturalHeight]})()`), [1004, 650]);
    assert.ok((await o.lire<[string, boolean][]>('window.__mots')).every(([, tient]) => tient));
    await o.cmd('Emulation.setEmulatedMedia', { media: 'print' });
    const b = await o.lire<{ cartes: number[][]; autres: number }>(`({cartes:[...document.querySelectorAll('.planche img')].map(i=>{const r=i.getBoundingClientRect();return[r.width/96*25.4,r.height/96*25.4].map(x=>Math.round(x*10)/10)}),autres:[...document.body.children].filter(e=>!e.matches('.planche')&&e.checkVisibility()).length})`);
    assert.deepEqual(b, { cartes: Array(10).fill([85, 55]), autres: 0 });
    const r = await o.cmd('Page.printToPDF', { preferCSSPageSize: true, printBackground: true }), pdf = Buffer.from((r.result ?? r).data, 'base64').toString('latin1');
    assert.equal(pdf.match(/\/Type\s*\/Page\b/g)?.length, 1, 'une seule feuille');
    await o.cmd('Emulation.setEmulatedMedia', { media: '' });
    await o.lire(`document.querySelector('.tir [aria-label=Fermer]').click()`); await o.jusqua(`!document.querySelector('.tir')`);
    assert.deepEqual(await o.lire(`[document.body.className.includes('imprime'),document.querySelectorAll('.planche').length]`), [false, 0]);
    assert.deepEqual(o.erreurs, []);
  } finally { s.fermer(); }
});

test('les fêtes : activer demande d’abord la date, remplacer demande son accord, et « Voir comme un client » ne change rien', { skip: sauter }, async () => {
  const proche = plusJours(LA.slice(0, 10), 12);
  const fete = (code: CodeFete, plus: Partial<FeteEspace> = {}): FeteEspace => ({ code, nomFr: null, nomWo: null, texteFr: null, texteWo: null, jour: null, confirmee: false, active: false, rappelJours: 30, ...plus });
  const FETES = [fete('FIN_ANNEE', { jour: `${LA.slice(0, 4)}-12-31` }), fete('KORITE', { jour: proche, active: true }), fete('TABASKI', { jour: '2020-05-17' }), fete('MAGAL', { jour: plusJours(proche, 30) }), fete('GAMOU', { jour: plusJours(proche, 40) }), fete('ANNIVERSAIRE'), fete('AUTRE')];
  const s = await servir({ ...REPONSES, '/api/espace/babacar': VIDE, '/api/espace/fetes': FETES, '/api/espace/fetes/ANNIVERSAIRE/activer': { action: 5 }, '/api/espace/fetes/KORITE/arreter': { action: 6 }, '/api/espace/fetes/TABASKI': { action: 7 }, '/api/public/offres': [] });
  try {
    for (const [l, h] of [[320, 640], [390, 844], [1280, 800]] as const) {
      const o = await nav.onglet(l, h), toucher = async (nom: string) => { await o.jusqua(bouton(nom)); await o.lire(`${bouton(nom)}.click()`); await o.attendre(80); }, depuis = s.recus.length, envois = () => s.recus.slice(depuis).filter((r) => r.methode !== 'GET').map((r) => [`${r.methode} ${r.chemin.split('/fetes/')[1]}`, r.corps && JSON.parse(r.corps)]);
      await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `sessionStorage.clear()` });
      await o.cmd('Page.navigate', { url: `${s.adresse}/espace/reglages` });
      await o.jusqua(`document.querySelectorAll('.regl.fe').length===7`);
      assert.deepEqual(await o.lire(`[...document.querySelectorAll('.regl.fe em')].map(e=>e.parentElement.textContent)`), [`La KoritéActiveSur le site jusqu’au ${await o.lire(`new Date('${proche}T12:00Z').toLocaleDateString('fr-FR',{day:'numeric',month:'long',timeZone:'UTC'})`)} ${proche.slice(0, 4)}, date à confirmer`], 'on voit tout de suite laquelle est active');
      assert.deepEqual(await o.lire(`(()=>{const t=[...document.querySelectorAll('.regl.fe button')].filter(b=>b.getBoundingClientRect().height<44).map(b=>b.textContent);if(document.documentElement.scrollWidth>innerWidth)t.push('déborde');return t})()`), []);
      // La date est passée : on la demande, rien ne part.
      await toucher('Activer : La Tabaski'); await o.jusqua(`document.querySelector('.tir input[type=date]')`);
      assert.match(await o.lire<string>(`document.querySelector('.tir .avertit').textContent`), /nouvelle date/);
      assert.equal(await o.lire(`document.querySelector('.tir input[type=date]').value`), '', 'la prochaine date n’est pas inventée');
      await o.lire(`document.querySelector('.tir form .btn').click()`); await o.attendre(60); assert.match(await o.lire<string>(`document.querySelector('.tir form [role=alert]').textContent`), /date/);
      assert.deepEqual(envois(), []);
      await o.lire(`(()=>{const c=document.querySelector('.tir input[type=date]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(c,'${proche}');c.dispatchEvent(new Event('input',{bubbles:true}))})()`); await o.attendre(60);
      assert.match(await o.lire<string>(`document.querySelector('.tir form').textContent`), /vers le .*selon la lune/); await o.lire(`document.querySelector('.tir .int').click()`); await o.attendre(60); assert.match(await o.lire<string>(`document.querySelector('.tir form').textContent`), /Le site écrit : « le /);
      await o.lire(`document.querySelector('.tir form .btn').click()`); await o.jusqua(`!document.querySelector('.tir')`);
      assert.deepEqual(envois(), [['PATCH TABASKI', { texteFr: null, texteWo: null, rappelJours: 30, jour: proche, confirmee: true }]]);
      // Une autre est active : il est prévenu, et « Non » ne change rien.
      await toucher('Activer : L’anniversaire'); await o.jusqua(`document.querySelector('.tir')`);
      assert.match(await o.lire<string>(`document.querySelector('.tir').textContent`), /Activer l’anniversaire .*La Korité sera arrêtée\./);
      await toucher('Non, ne rien changer'); await o.jusqua(`!document.querySelector('.tir')`); assert.equal(envois().length, 1);
      await toucher('Activer : L’anniversaire'); await toucher('Oui, activer'); await o.jusqua(`!document.querySelector('.tir')`);
      assert.deepEqual(envois()[1], ['POST ANNIVERSAIRE/activer', { remplace: 'KORITE' }]);
      await toucher('Voir comme un client : Le Grand Magal'); await o.jusqua(`document.querySelector('.apercu-fete .fete.f-magal .defile svg')`);
      assert.match(await o.lire<string>(`document.querySelector('.apercu-fete').innerText`), /Rien n’est sur le site tant que vous n’activez pas[^]*Le Grand Magal[^]*selon la\u00a0lune/);
      assert.equal(await o.lire(`document.querySelector('.apercu-fete').scrollWidth>innerWidth`), false);
      // Le message « L'anniversaire est sur le site » ne cache pas l'aperçu.
      assert.equal(await o.lire(`[...document.querySelectorAll('.toast.la')].filter(e=>{const b=e.getBoundingClientRect();return b.height&&getComputedStyle(e).position==='fixed'}).length`), 0);
      await toucher('Wolof'); await o.jusqua(`document.querySelector('.apercu-fete h2').textContent.includes('Màggal')`); await toucher('Fermer'); await o.jusqua(`!document.querySelector('.apercu-fete')`);
      assert.equal(envois().length, 2, 'l’aperçu n’envoie rien');
      await toucher('Arrêter : La Korité'); await o.attendre(100); assert.equal(envois()[2]![0], 'POST KORITE/arreter');
      assert.deepEqual(o.erreurs, []); await o.fermer();
    }
  } finally { s.fermer(); }
});

test('« Aujourd’hui » rappelle une fête proche ou passée, sans rien changer tout seul', { skip: sauter }, async () => {
  const jour = plusJours(LA.slice(0, 10), 9), passe = plusJours(LA.slice(0, 10), -1);
  const s = await servir({ ...REPONSES, '/api/espace/aujourdhui': { ...REPONSES['/api/espace/aujourdhui'], fetes: [{ code: 'KORITE', nomFr: null, jour, quoi: 'APPROCHE' }, { code: 'GAMOU', nomFr: null, jour: passe, quoi: 'PASSEE' }], feteActive: { code: 'ANNIVERSAIRE', nomFr: null } },
    '/api/espace/fetes': [{ code: 'GAMOU', nomFr: null, nomWo: null, texteFr: null, texteWo: null, jour: passe, confirmee: true, active: false, rappelJours: 30 }], '/api/espace/fetes/KORITE/activer': { action: 5 }, '/api/espace/fetes/KORITE/plus-tard': { action: 6 } });
  try {
    for (const [l, h] of [[320, 640], [1280, 800]] as const) {
      const o = await nav.onglet(l, h), envois = () => s.recus.filter((r) => r.methode === 'POST').map((r) => r.chemin.split('/fetes/')[1]), avant = envois().length;
      await o.cmd('Page.navigate', { url: `${s.adresse}/espace` }); await o.jusqua(`document.querySelector('.rappels-f')`); await o.attendre(150);
      const texte = await o.lire<string>(`document.querySelector('.rappels-f').innerText`);
      assert.match(texte, /La Korité approche\. L’activer ?[^]*Dans 9 jours/); assert.match(texte, /Le Gamou est passé\. Quelle est la prochaine date/);
      assert.equal(envois().length, avant);
      await o.lire(`${bouton('Activer : La Korité')}.click()`); await o.jusqua(`document.querySelector('.tir')`); assert.match(await o.lire<string>(`document.querySelector('.tir').textContent`), /L’anniversaire sera arrêté\./);
      await o.lire(`${bouton('Oui, activer')}.click()`); await o.jusqua(`!document.querySelector('.tir')`); await o.lire(`${bouton('Plus tard : La Korité')}.click()`); await o.attendre(120);
      assert.deepEqual(envois().slice(avant), ['KORITE/activer', 'KORITE/plus-tard']);
      await o.jusqua(bouton('Mettre la date : Le Gamou') + '.disabled===false'); await o.lire(`${bouton('Mettre la date : Le Gamou')}.click()`); await o.jusqua(`document.querySelector('.tir input[type=date]')`);
      assert.deepEqual(await o.lire(`[document.querySelector('.tir input[type=date]').value,document.documentElement.scrollWidth>innerWidth]`), ['', false]);
      assert.deepEqual(o.erreurs, []); await o.fermer();
    }
  } finally { s.fermer(); }
});

test('sans le service des photos : Réglages dit ce qui manque, et « Retirer » marche déjà pour la photo et le vocal du site', { skip: sauter }, async () => {
  const livre = { photoUrl: DEFAUT.photoUrl, photoTravailUrl: null, photoLivraisonUrl: null, vocal: { url: DEFAUT.vocalUrl, texteFr: DEFAUT.vocalTexteFr, texteWo: '' }, depuis: null };
  const s = await servir({ ...REPONSES, '/api/espace/photos': { disponibles: false }, '/api/espace/babacar': { ...livre, action: 4 } });
  try {
    for (const [l, h] of [[390, 844], [1280, 800]] as const) {
      const o = await nav.onglet(l, h);
      await o.cmd('Page.navigate', { url: `${s.adresse}/espace/reglages` });
      await o.jusqua(bouton('Retirer la photo : Votre visage'));
      const texte = await o.lire<string>(`document.body.innerText`);
      assert.match(texte, /il manque le service qui les garde \(Cloudinary\)/); assert.match(texte, /Il manque ses mots en wolof/);
      assert.deepEqual(await o.lire(`[...document.querySelectorAll('button')].filter(b=>/^(Ajouter|Changer|Retirer) (la photo|le message)/.test(b.ariaLabel??'')).map(b=>b.ariaLabel)`), ['Retirer la photo : Votre visage', 'Retirer le message vocal']);
      await o.lire(`${bouton('Retirer le message vocal')}.click()`); await o.attendre(200);
      assert.deepEqual(JSON.parse(s.recus.filter((r) => r.methode === 'PATCH').at(-1)!.corps), { vocal: null });
      assert.ok(await o.lire(`document.documentElement.scrollWidth<=innerWidth`));
      assert.deepEqual(o.erreurs, []);
    }
  } finally { s.fermer(); }
});

test('« Ajouter des poulets » : « Ces poulets sont : », et la date seulement s’ils ne sont pas encore prêts', { skip: sauter }, async () => {
  const s = await servir({ ...REPONSES, '/api/espace/offres': [], '/api/espace/eleveurs': [{ id: 1, nom: 'Modou', zone: 'Keur Massar', telephone: null, adresse: null, notes: null, actif: true, poulets: 0, exemple: false }], '/api/espace/types': [{ id: 1, nomFr: 'Poulet de chair', nomWo: null }], '/api/espace/photos': { disponibles: true } });
  const photo = await sharp({ create: { width: 60, height: 60, channels: 3, background: '#0b4a32' } }).jpeg().toBuffer(), jour = jourDakar(new Date(Date.now() + 5 * 86_400_000));
  try {
    for (const [l, h] of [[320, 640], [390, 844], [1280, 800]] as const) {
      const o = await nav.onglet(l, h), choisir = (n: number) => o.lire(`document.querySelectorAll('.tir [name^=prets]')[${n}].click()`);
      const ecrire = (q: string, v: string) => o.lire(`(()=>{const c=document.querySelector(${JSON.stringify(q)});Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(c,'${v}');c.dispatchEvent(new Event('input',{bubbles:true}))})()`);
      const partis = () => s.recus.filter((r) => r.methode === 'POST'), envoyer = async () => { await o.lire(`document.querySelector('.tir form').requestSubmit()`); await o.attendre(150); };
      await o.cmd('Page.navigate', { url: `${s.adresse}/espace/stocks` });
      // L'essai d'avant a laissé son brouillon dans ce navigateur.
      await o.jusqua(bouton('Ajouter des poulets')); await o.lire(`localStorage.removeItem('vl-brouillon-lots')`); await o.lire(`${bouton('Ajouter des poulets')}.click()`); await o.jusqua(`document.querySelector('.tir [name^=prets]')`);
      const texte = () => o.lire<string>(`document.querySelector('.tir').innerText.replace(/\\u00a0/g,' ')`);
      assert.match(await texte(), /Ces poulets sont :\s+Déjà disponibles\s+Pas encore prêts/); assert.doesNotMatch(await texte(), /plus tard|réserver/);
      assert.deepEqual(await o.lire(`[document.querySelectorAll('.tir [name^=prets]')[0].checked,!!document.querySelector('.tir [name=date]')]`), [true, false], 'disponibles au départ, sans date');
      await ecrire('.tir [name=stock]', '20'); await ecrire('.tir [name=poidsDe]', '1,5'); await ecrire('.tir [name=prixEleveur]', '3000'); await ecrire('.tir [name=prixVente]', '3500');
      const avant = partis().length;
      // Pas encore prêts : la date est obligatoire.
      await choisir(1); await o.attendre(60);
      assert.match(await texte(), /Ils seront prêts le :[\s\S]*Les clients pourront les réserver\./);
      await envoyer(); assert.match(await texte(), /Choisissez le jour où ils seront prêts\./); assert.equal(partis().length, avant, 'rien ne part sans la date');
      await ecrire('.tir [name=date]', jour);
      // Il change d'avis : la date écrite ne part pas.
      if (l === 390) await choisir(0);
      // La photo d'exemple, et ce que le site écrira.
      assert.equal(await o.lire(`document.querySelector('.tir .photo').checkVisibility()`), false, 'le facultatif attend sous « Plus de détails »'); await o.lire(`document.querySelector('.tir .lot > details summary').click()`);
      await donner(o, '.tir input[type=file]', photo, 'a.jpg', 'image/jpeg'); await o.jusqua(`document.querySelector('.tir [name=illustration]')`);
      assert.match(await texte(), /C’est une photo d’exemple, pas les vrais poulets\s+Le site écrira « Photo d’illustration »\./);
      assert.ok(await o.lire(`document.querySelector('.tir').scrollWidth<=document.querySelector('.tir').clientWidth&&[...document.querySelectorAll('.tir .choix label')].every(e=>e.getBoundingClientRect().height>=44)`), `${l} px`);
      assert.deepEqual(o.erreurs, []);
    }
    // Ce qui part vraiment.
    for (const [n, attendu] of [[0, null], [1, jour]] as const) {
      const o = await nav.onglet(390, 844);
      await o.cmd('Page.navigate', { url: `${s.adresse}/espace/stocks` });
      // L'essai d'avant a laissé son brouillon dans ce navigateur.
      await o.jusqua(bouton('Ajouter des poulets')); await o.lire(`localStorage.removeItem('vl-brouillon-lots')`); await o.lire(`${bouton('Ajouter des poulets')}.click()`); await o.jusqua(`document.querySelector('.tir [name^=prets]')`);
      const ecrire = (q: string, v: string) => o.lire(`(()=>{const c=document.querySelector(${JSON.stringify(q)});Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(c,'${v}');c.dispatchEvent(new Event('input',{bubbles:true}))})()`);
      await ecrire('.tir [name=stock]', '20'); await ecrire('.tir [name=poidsDe]', '1,5'); await ecrire('.tir [name=prixEleveur]', '3000'); await ecrire('.tir [name=prixVente]', '3500');
      await o.lire(`document.querySelectorAll('.tir [name^=prets]')[1].click()`); await o.attendre(60); await ecrire('.tir [name=date]', jour);
      await o.lire(`document.querySelectorAll('.tir [name^=prets]')[${n}].click()`); await o.attendre(60);
      const avant = s.recus.length;
      await o.lire(`document.querySelector('.tir form').requestSubmit()`); await o.jusqua(bouton('Mettre sur le site')); assert.equal(s.recus.slice(avant).some((r) => r.methode === 'POST'), false, 'rien ne part avant le résumé');
      await o.lire(`${bouton('Mettre sur le site')}.click()`); await o.attendre(300);
      const envoi = s.recus.slice(avant).find((r) => r.methode === 'POST' && r.chemin === '/api/espace/lots');
      assert.equal(JSON.parse(envoi!.corps).lots[0].disponibleLe, attendu);
    }
  } finally { s.fermer(); }
});

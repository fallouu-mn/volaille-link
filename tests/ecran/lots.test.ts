import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { CHROME, ouvrirNavigateur, servir, type Onglet } from './navigateur.ts';

// Plusieurs lots chez un éleveur, enregistrés ensemble, et le poids d'une offre déjà en ligne. Des réponses d'essai : ni base, ni internet.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : le formulaire des lots n’est pas contrôlé';
const eleveur = (id: number, nom: string, zone: string) => ({ id, nom, telephone: null, adresse: null, zone, notes: null, actif: true, poulets: 0, exemple: false });
const type = (id: number, nomFr: string) => ({ id, nomFr, nomWo: null, descriptionFr: null, descriptionWo: null, photoUrl: null, rare: false, masque: false });
const offre = (id: number, plus: object = {}) => ({ id, typeId: 1, nomType: 'Poulet de chair', eleveurId: 2, nomEleveur: 'Fatou', zone: 'Rufisque', eleveurActif: true, poids: '1,5 à 1,8 kg', stock: 40, stockReference: 40, prixEleveur: 3000, prixVente: 3500, photoUrl: null, photoIllustration: false, ageSemaines: null, sexe: null, note: null, visible: true,
  disponibleLe: null, stockVerifieLe: new Date().toISOString(), exemple: false, demandes: 0, gardes: 0, reservations: 0, compteLe: null, prevus: null, arrives: null, attentes: 0, enVente: true, ...plus });
const depart = (): Record<string, unknown> => ({ '/api/moi': { ok: true }, '/api/espace/offres': [], '/api/espace/eleveurs': [eleveur(1, 'Modou', 'Keur Massar'), eleveur(2, 'Fatou', 'Rufisque')], '/api/espace/types': [type(1, 'Poulet de chair'), type(2, 'Poulet du pays')], '/api/espace/photos': { disponibles: false },
  '/api/espace/reglages': { whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: [], adresseSite: null, rappelA: '07:30', cleNotifications: null }, '/api/espace/notifications': { appareils: 0 },
  '/api/espace/aujourdhui': { demandes: [], aLivrer: [], aRegler: [], enAttente: [], aConfirmer: [], gagneCeMois: 0, pouletsCeMois: 0, semaine: [], gagneAvant: 0, fetes: [], feteActive: null, resteAEncaisser: 0, dettes: [], reserves: [] } });

let nav: Awaited<ReturnType<typeof ouvrirNavigateur>>;
before(async () => { if (!sauter) nav = await ouvrirNavigateur(); });
after(async () => { await nav?.fermer(); });
const outils = (o: Onglet, adresse: string) => {
  const bouton = (t: string, dans = '') => `[...document.querySelectorAll(${JSON.stringify(`main button,.tir ${dans} button`)})].find(b=>b.checkVisibility()&&b.textContent===${JSON.stringify(t)}&&!b.disabled)`;
  return {
    ouvrir: async () => { await o.cmd('Page.navigate', { url: `${adresse}/espace/stocks` }); await o.jusqua(bouton('Ajouter des poulets')); },
    toucher: async (t: string, dans = '') => { const b = dans ? `[...document.querySelectorAll('.tir ${dans} button')].find(b=>b.textContent===${JSON.stringify(t)})` : bouton(t); await o.jusqua(b); await o.lire(`${b}.click()`); await o.attendre(60); },
    remplir: async (v: Record<string, string>) => { for (const [nom, x] of Object.entries(v)) await o.lire(`(()=>{const e=document.querySelector('.tir [name=${nom}]');Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,${JSON.stringify(x)});for(const q of ['input','change'])e.dispatchEvent(new Event(q,{bubbles:true}))})()`); },
    valeurs: (...noms: string[]) => o.lire<string[]>(`${JSON.stringify(noms)}.map(n=>document.querySelector('.tir [name='+n+']').value)`),
    titre: (t: string) => o.jusqua(`document.querySelector('.tir h2')?.textContent===${JSON.stringify(t)}`),
    texte: (q: string) => o.lire<string>(`document.querySelector(${JSON.stringify(q)}).innerText.replace(/\\s+/g,' ').trim()`),
    /** Rien ne dépasse, et chaque bouton se touche. */
    propre: async (l: number) => assert.deepEqual(await o.lire(`(()=>{const p=document.querySelector('.tir'),r=p.getBoundingClientRect();return [p.scrollWidth<=p.clientWidth+1,[...p.querySelectorAll('button,summary,select,input:not([type=radio],[type=checkbox]),label.co,a.btn')].filter(b=>{const x=b.getBoundingClientRect();return x.width&&(x.height<43.5||x.left<r.left-1||x.right>r.right+1)}).map(b=>(b.name??'')+b.textContent)]})()`), [true, []], `${l} px`),
  };
};

for (const [l, h] of [[320, 640], [390, 844], [1280, 800]] as const) test(`plusieurs lots : un éleveur choisi une fois, dupliquer, ajouter, enlever, un résumé, un seul envoi, ${l} px`, { skip: sauter }, async () => {
  const r = depart(), s = await servir(r), o = await nav.onglet(l, h), { ouvrir, toucher, remplir, valeurs, titre, texte, propre } = outils(o, s.adresse);
  try {
    await ouvrir(); await toucher('Ajouter des poulets'); await titre('Ajouter des poulets');
    const err = () => texte('.tir .err');
    await toucher('Voir le résumé'); assert.equal(await err(), 'Choisissez l’éleveur.', 'deux éleveurs : on ne choisit pas à sa place');
    await remplir({ eleveur: '2' }); await toucher('Voir le résumé'); assert.equal(await err(), 'Indiquez le poids en kilos, par exemple de 1,5 à 1,8.');
    await remplir({ poidsDe: '1,8', poidsA: '1.5' }); await toucher('Voir le résumé'); assert.equal(await err(), 'Le poids commence par le plus petit : de 1,5 à 1,8.');
    await remplir({ type: '2', poidsDe: '1,5', poidsA: '1,8', stock: '40', prixEleveur: '3000', prixVente: '2900', note: 'Paie le lundi' });
    await toucher('+ Ajouter un autre lot'); assert.equal(await o.lire(`document.querySelectorAll('.lot').length`), 1, 'le lot d’abord juste, puis le suivant');
    await remplir({ prixVente: '3500' }); assert.equal(await texte('.tir .somme'), 'Vous gagnez 500 F par poulet');
    // « + Ajouter un autre lot » garde le type, pas le reste ; « Dupliquer » copie tout.
    await toucher('+ Ajouter un autre lot'); assert.deepEqual(await valeurs('type', 'poidsDe', 'stock', 'prixVente', 'note'), ['2', '', '', '', '']);
    assert.equal(await texte('.lot.ferme p'), 'Lot 1 : 40 × Poulet du pays 1,5 à 1,8 kg, vendu 3 500 F'); await propre(l);
    await toucher('Dupliquer', '[data-lot="1"]'); assert.deepEqual(await valeurs('type', 'poidsDe', 'poidsA', 'stock', 'prixEleveur', 'prixVente', 'note'), ['2', '1,5', '1,8', '40', '3000', '3500', 'Paie le lundi']);
    assert.equal(await o.lire(`document.querySelector('.lot:not(.ferme)').dataset.lot`), '2', 'la copie suit son modèle');
    await remplir({ poidsDe: '2', poidsA: '', stock: '25', prixVente: '4 500', age: '8', sexe: 'COQ', note: '' });
    // Le lot 3 est encore vide : il s'ouvre et dit ce qui manque.
    await toucher('Voir le résumé'); assert.match(await err(), /^Lot 3 : Indiquez le poids/); assert.equal(await o.lire(`document.querySelector('.lot:not(.ferme)').dataset.lot`), '3');
    await toucher('Enlever', '[data-lot="3"]'); assert.equal(await o.lire(`document.querySelectorAll('.lot').length`), 2);
    await toucher('Voir le résumé'); await titre('Tout est bon ?'); await propre(l);
    assert.deepEqual(await o.lire(`[...document.querySelectorAll('.resume > div')].map(d=>d.innerText.replace(/\\s+/g,' '))`), [
      '40 × Poulet du pays 1,5 à 1,8 kg, déjà disponibles Éleveur 3 000 F, vente 3 500 F : vous gagnez 500 F par poulet Note : Paie le lundi',
      '25 × Poulet du pays 2 kg, déjà disponibles 8 semaines, coqs Éleveur 3 000 F, vente 4 500 F : vous gagnez 1 500 F par poulet']);
    assert.match(await texte('.tir'), /Chez Fatou, Rufisque[\s\S]*65 poulets : 57 500 F pour vous si tout est vendu, avant le transport\./);
    assert.deepEqual(s.recus.filter((x) => x.methode !== 'GET'), [], 'rien n’est parti avant la confirmation');
    r['/api/espace/lots'] = { action: 5, offres: [offre(11), offre(12, { poids: '2 kg', stock: 25 })] }; r['/api/espace/offres'] = [offre(11), offre(12, { poids: '2 kg', stock: 25 })];
    await toucher('Mettre sur le site'); await titre('C’est sur le site'); await propre(l);
    const partis = s.recus.filter((x) => x.methode !== 'GET'), { cle, ...corps } = JSON.parse(partis[0]!.corps) as Record<string, unknown>;
    assert.deepEqual([partis.length, partis[0]!.methode, partis[0]!.chemin, typeof cle], [1, 'POST', '/api/espace/lots', 'string']);
    const lot = { typeId: 2, prixEleveur: 3000, disponibleLe: null, photoUrl: null, photoIllustration: false };
    assert.deepEqual(corps, { eleveurId: 2, lots: [{ ...lot, poidsMin: 1500, poidsMax: 1800, stock: 40, prixVente: 3500, ageSemaines: null, sexe: null, note: 'Paie le lundi' }, { ...lot, poidsMin: 2000, poidsMax: 2000, stock: 25, prixVente: 4500, ageSemaines: 8, sexe: 'COQ', note: null }] });
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); s.fermer(); }
});

for (const [l, h] of [[320, 640], [390, 844], [1280, 800]] as const) test(`« Je ne connais pas le poids » : à l’ajout, au résumé, dans l’envoi, puis à la modification, ${l} px`, { skip: sauter }, async () => {
  const r = depart(), s = await servir(r), o = await nav.onglet(l, h), { ouvrir, toucher, remplir, valeurs, titre, texte, propre } = outils(o, s.adresse);
  const cocher = async () => { await o.lire(`document.querySelector('.tir [name=sansPoids]').click()`); await o.attendre(60); }, voit = () => o.lire<boolean>(`document.querySelector('.tir [name=poidsDe]').checkVisibility()`);
  try {
    await ouvrir(); await toucher('Ajouter des poulets'); await titre('Ajouter des poulets'); await remplir({ eleveur: '1', poidsDe: '1,5', stock: '12', prixEleveur: '3000', prixVente: '3500' });
    assert.equal(await voit(), true); await cocher(); assert.equal(await voit(), false); await propre(l);
    await cocher(); assert.deepEqual([await voit(), await valeurs('poidsDe')], [true, ['1,5']], 'changer d’avis n’efface rien'); await cocher();
    await toucher('+ Ajouter un autre lot'); assert.deepEqual([await voit(), await texte('.lot.ferme small')], [true, 'poids pas connu, vendu 3 500 F'], 'le lot suivant redemande le poids');
    await toucher('Enlever', '[data-lot="2"]'); await toucher('Voir le résumé'); await titre('Tout est bon ?'); assert.match(await texte('.resume'), /12 × Poulet de chair poids pas connu, déjà disponibles/);
    const neuf = offre(21, { poids: null, stock: 12 }); r['/api/espace/lots'] = { action: 5, offres: [neuf] }; r['/api/espace/offres'] = [neuf]; r['/api/espace/offres/21'] = { action: 6 };
    await toucher('Mettre sur le site'); await titre('C’est sur le site'); const { lots: [lot] } = JSON.parse(s.recus.find((x) => x.methode === 'POST')!.corps); assert.deepEqual([lot.poidsMin, lot.poidsMax], [null, null]);
    // Modifier : la case est déjà cochée ; sans elle, il faut un poids.
    const envoi = async () => { await toucher('Enregistrer'); await o.jusqua(`!document.querySelector('.tir')`); return JSON.parse(s.recus.filter((x) => x.methode === 'PATCH').at(-1)!.corps) as Record<string, unknown>; }, modifier = async () => { await toucher('Modifier'); await o.jusqua(`document.querySelector('.tir [name=sansPoids]')`); };
    await toucher('Fermer'); await modifier(); assert.equal(await voit(), false); await propre(l); assert.equal('poidsMin' in await envoi(), false);
    await modifier(); await cocher(); await toucher('Enregistrer'); assert.match(await texte('.tir .err'), /Indiquez le poids/); await remplir({ poidsDe: '2' }); assert.equal((await envoi()).poidsMin, 2000);
    r['/api/espace/offres'] = [offre(21)]; await ouvrir(); await modifier(); assert.equal(await voit(), true); await cocher(); const c = await envoi(); assert.deepEqual([c.poidsMin, c.poidsMax], [null, null]);
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); s.fermer(); }
});

test('modifier : un ancien poids écrit à la main reste tant qu’on n’y touche pas, puis se corrige', { skip: sauter }, async () => {
  const s = await servir({ ...depart(), '/api/espace/offres': [offre(1, { poids: 'gros' }), offre(2, { poids: '1.5-2kg', note: 'Paie le lundi', ageSemaines: 7 })], '/api/espace/offres/1': { action: 3 }, '/api/espace/offres/2': { action: 4 } }), o = await nav.onglet(390, 844), { ouvrir, toucher, remplir, valeurs, texte, propre } = outils(o, s.adresse);
  const envoi = async () => { await toucher('Enregistrer'); await o.jusqua(`!document.querySelector('.tir')`); return JSON.parse(s.recus.filter((x) => x.methode === 'PATCH').at(-1)!.corps) as Record<string, unknown>; };
  const modifier = async (n: number) => { await o.lire(`[...document.querySelectorAll('main .stock')][${n}].querySelector('button[aria-label^="Modifier"],.act button').click()`); await o.jusqua(`document.querySelector('.tir [name=poidsDe]')`); };
  try {
    await ouvrir(); await o.jusqua(`document.querySelectorAll('main .stock').length===2`); assert.match(await texte('main'), /gros[\s\S]*Note : Paie le lundi/, 'les anciens poids se lisent toujours');
    await modifier(0); await propre(390); assert.deepEqual(await valeurs('poidsDe', 'poidsA'), ['', '']);
    assert.equal('poidsMin' in await envoi(), false, 'l’ancien poids n’est pas effacé');
    await modifier(0); await remplir({ poidsDe: '2,5', poidsA: '3', note: 'Lourds' });
    const c = await envoi(); assert.deepEqual([c.poidsMin, c.poidsMax, c.note], [2500, 3000, 'Lourds']);
    await modifier(1); assert.deepEqual(await valeurs('poidsDe', 'poidsA', 'age', 'note'), ['1,5', '2', '7', 'Paie le lundi']);
    const d = await envoi(); assert.deepEqual(['poidsMin' in d, 'ageSemaines' in d, d.note], [false, false, 'Paie le lundi']);
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); s.fermer(); }
});

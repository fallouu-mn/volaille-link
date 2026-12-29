import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { jourDakar } from '../../partage/metier.ts';
import { CHROME, ouvrirNavigateur, servir, type Onglet } from './navigateur.ts';

// Le premier jour de Babacar, et l'écran sur lequel son espace s'ouvre. Des réponses d'essai : ni base, ni internet.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : le premier jour n’est pas contrôlé';
const LA = new Date().toISOString();
const eleveur = (id: number, nom: string, exemple = false) => ({ id, nom, telephone: null, adresse: null, zone: 'Keur Massar', notes: null, actif: true, poulets: 0, exemple });
const OFFRE = { id: 2, typeId: 1, nomType: 'Poulet de chair', eleveurId: 7, nomEleveur: 'Modou', zone: 'Keur Massar', eleveurActif: true, poids: null, stock: 25, stockReference: 25, prixEleveur: 3000, prixVente: 3500, photoUrl: null, photoIllustration: false, ageSemaines: null, sexe: null, note: null, visible: true,
  disponibleLe: null, stockVerifieLe: LA, exemple: false, demandes: 0, gardes: 0, reservations: 0, compteLe: null, prevus: null, arrives: null, attentes: 0, enVente: true };
const depart = (): Record<string, unknown> => ({ '/api/moi': { ok: true }, '/api/espace/lots': { action: 4, offres: [OFFRE] }, '/api/espace/offres': [], '/api/espace/eleveurs': [], '/api/espace/types': [{ id: 1, nomFr: 'Poulet de chair', nomWo: null, descriptionFr: null, descriptionWo: null, photoUrl: null, rare: false, masque: false }], '/api/espace/photos': { disponibles: false },
  '/api/espace/reglages': { whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: [], adresseSite: null, rappelA: '07:30', cleNotifications: null }, '/api/espace/notifications': { appareils: 0 },
  '/api/espace/aujourdhui': { demandes: [], aLivrer: [], aRegler: [], enAttente: [], aConfirmer: [], gagneCeMois: 0, pouletsCeMois: 0, semaine: [], gagneAvant: 0, fetes: [], feteActive: null, resteAEncaisser: 0, dettes: [], reserves: [] } });

let nav: Awaited<ReturnType<typeof ouvrirNavigateur>>;
before(async () => { if (!sauter) nav = await ouvrirNavigateur(); });
after(async () => { await nav?.fermer(); });

type Site = Awaited<ReturnType<typeof servir>>;
async function avec(l: number, h: number, reponses: Record<string, unknown>, suite: (o: Onglet, s: Site, aller: (ou: string) => Promise<void>) => Promise<void>): Promise<void> {
  const s = await servir(reponses), o = await nav.onglet(l, h);
  try {
    // Lire et écrire passent par la même adresse : l'ajout reçoit sa vraie réponse.
    await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `(()=>{const f=window.fetch;window.fetch=async(u,i)=>{const r=await f(u,i),c=String(u);if(i?.method!=='POST')return r;if(c.endsWith('/espace/eleveurs'))return new Response('{"id":7,"action":3}',{status:201});return r}})()` });
    await suite(o, s, async (ou) => { await o.cmd('Page.navigate', { url: `${s.adresse}${ou}` }); await o.jusqua(`document.readyState==='complete'&&document.querySelector('.zone h1')`); });
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); s.fermer(); }
}
const bouton = (t: string) => `[...document.querySelectorAll('main a,main button,.tir a,.tir button,#tiroirs button,#tiroirs a')].find(b=>b.textContent===${JSON.stringify(t)}&&!b.disabled)`;
const toucher = async (o: Onglet, t: string) => { await o.jusqua(bouton(t)); await o.lire(`${bouton(t)}.click()`); };
const ecrire = async (o: Onglet, nom: string, v: string) => { await o.jusqua(`document.querySelector('.tir [name=${nom}]')`); await o.lire(`(()=>{const e=document.querySelector('.tir [name=${nom}]');Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value').set.call(e,${JSON.stringify(v)});for(const q of ['input','change'])e.dispatchEvent(new Event(q,{bubbles:true}))})()`); };
/** Par le menu : retaper l'adresse rouvrirait le dernier écran de la journée. */
const jour = (o: Onglet) => o.lire(`[...document.querySelectorAll('nav a[href="/espace"]')].find(a=>a.checkVisibility()).click()`);
const titre = (t: string) => `document.querySelector('.tir h2')?.textContent===${JSON.stringify(t)}`;
const propre = async (o: Onglet, l: number) => assert.deepEqual(await o.lire(`[document.documentElement.scrollWidth<=innerWidth,[...document.querySelectorAll('.pas3 .bt,.tir button,.tir a.btn')].filter(b=>b.getBoundingClientRect().height<43.5).map(b=>b.textContent)]`), [true, []], `${l} px`);

for (const [l, h] of [[320, 640], [390, 844], [1280, 800]] as const) test(`le premier jour : l’éleveur, ses poulets, puis le site, sans quitter le chemin, ${l} px`, { skip: sauter }, async () => {
  // Un éleveur d'exemple ne compte pas : ses poulets n'iraient jamais sur le site.
  const r = depart(); r['/api/espace/eleveurs'] = [eleveur(1, 'Exemple', true)];
  await avec(l, h, r, async (o, s, aller) => {
    await aller('/espace'); await o.jusqua(`document.querySelector('.pas3')`);
    assert.deepEqual(await o.lire(`[...document.querySelectorAll('.pas3 b')].map(b=>b.textContent)`), ['Votre éleveur', 'Ses poulets', 'Voir le site']);
    assert.doesNotMatch(await o.lire<string>(`document.querySelector('main').innerText`), /stocks sont vérifiés/);
    await propre(o, l);
    await toucher(o, 'Ajouter votre éleveur'); await o.jusqua(titre('Ajouter des poulets')); await propre(o, l);
    assert.match(await o.lire<string>(`document.querySelector('.tir .nouveau').innerText`), /^D’abord, votre éleveur/);
    assert.equal(await o.lire(`document.querySelector('.tir [name=eleveur]').value`), '+', 'l’éleveur d’exemple n’est pas proposé d’office');
    await ecrire(o, 'nom', 'Modou'); await ecrire(o, 'zone', 'Keur Massar');
    await ecrire(o, 'poidsDe', '1,5'); await ecrire(o, 'poidsA', '1,8'); await ecrire(o, 'stock', '25'); await ecrire(o, 'prixEleveur', '3000'); await ecrire(o, 'prixVente', '3500');
    r['/api/espace/eleveurs'] = [eleveur(1, 'Exemple', true), eleveur(7, 'Modou')]; r['/api/espace/offres'] = [OFFRE];
    await toucher(o, 'Voir le résumé'); await o.jusqua(titre('Tout est bon ?')); await propre(o, l);
    assert.match(await o.lire<string>(`document.querySelector('.tir').innerText`), /Chez Modou, Keur Massar Nouvel éleveur/);
    await toucher(o, 'Mettre sur le site'); await o.jusqua(titre('C’est sur le site'));
    const envois = s.recus.filter((x) => x.methode === 'POST').map((x) => [x.chemin, JSON.parse(x.corps)]);
    assert.deepEqual([envois.length, envois[0]![0], envois[0]![1].eleveurId, envois[0]![1].eleveur.nom, envois[0]![1].eleveur.zone, envois[0]![1].lots.length, envois[0]![1].lots[0].stock], [1, '/api/espace/lots', null, 'Modou', 'Keur Massar', 1, 25], 'l’éleveur et ses poulets partent ensemble');
    await toucher(o, 'Fermer'); await o.jusqua(`!document.querySelector('.tir')`); await jour(o); await o.jusqua(`document.querySelector('.calme')`);
    assert.equal(await o.lire(`document.querySelector('.pas3')`), null, 'avec du stock, les trois pas disparaissent');
    assert.match(await o.lire<string>(`document.querySelector('.calme').innerText`), /Tous les stocks sont vérifiés/);
  });
});

test('« Ajouter un éleveur » propose ses poulets ; « Plus tard » ne fait rien ; « Aujourd’hui » reprend au deuxième pas', { skip: sauter }, async () => {
  const r = depart();
  await avec(390, 844, r, async (o, s, aller) => {
    for (const suite of ['Plus tard', 'Ajouter ses poulets']) {
      r['/api/espace/eleveurs'] = [];
      await aller('/espace/eleveurs'); await toucher(o, 'Ajouter un éleveur'); await ecrire(o, 'nom', 'Modou'); await ecrire(o, 'zone', 'Keur Massar');
      r['/api/espace/eleveurs'] = [eleveur(7, 'Modou')];
      await toucher(o, 'Ajouter'); await o.jusqua(titre('Modou est ajouté')); await propre(o, 390); await toucher(o, suite);
      if (suite === 'Plus tard') { await o.jusqua(`!document.querySelector('.tir')`); assert.equal(await o.lire('location.pathname'), '/espace/eleveurs'); }
      else { await o.jusqua(titre('Ajouter des poulets')); assert.deepEqual(await o.lire(`[location.pathname,document.querySelector('.tir [name=eleveur]').value]`), ['/espace/stocks', '7']); }
    }
    assert.equal(s.recus.filter((x) => x.methode === 'POST').length, 2, 'deux éleveurs, rien d’autre');
    await aller('/espace/stocks'); await jour(o); await o.jusqua(`document.querySelector('.pas3 .fait')`);
    assert.deepEqual(await o.lire(`[document.querySelectorAll('.pas3 .fait').length,document.querySelector('.pas3 .fait small').textContent]`), [1, 'Modou, Keur Massar']);
    await toucher(o, 'Ajouter ses poulets'); await o.jusqua(titre('Ajouter des poulets'));
  });
});

test('l’espace s’ouvre sur « Aujourd’hui » chaque nouveau jour, et sur le dernier écran dans la même journée', { skip: sauter }, async () => {
  await avec(390, 844, { ...depart(), '/api/espace/offres': [OFFRE], '/api/espace/eleveurs': [eleveur(7, 'Modou')] }, async (o, s, aller) => {
    const ici = () => o.lire<string>('location.pathname'), garder = (jour: string, ou: string) => o.lire(`localStorage.setItem('vl-espace-ecran','${jour} ${ou}')`), cache = (oui: boolean) => o.lire(`(()=>{Object.defineProperty(document,'visibilityState',{value:'${oui ? 'hidden' : 'visible'}',configurable:true});document.dispatchEvent(new Event('visibilitychange'))})()`);
    await aller('/espace/stocks'); await o.jusqua(`localStorage.getItem('vl-espace-ecran')==='${jourDakar()} /espace/stocks'`);
    await aller('/espace'); await o.jusqua(`location.pathname==='/espace/stocks'`);
    await o.attendre(300); // la page finit d'écrire l'écran du jour avant qu'on écrive « hier » à sa place
    for (const depuis of ['/espace', '/espace/stocks']) { await garder('2020-01-01', '/espace/stocks'); await aller(depuis); await o.jusqua(`location.pathname==='/espace'&&localStorage.getItem('vl-espace-ecran')==='${jourDakar()} /espace'`); }
    // Une notification mène toujours à sa commande.
    await garder('2020-01-01', '/espace/stocks'); await aller('/espace/commandes?commande=1'); await o.attendre(400); assert.equal(await ici(), '/espace/commandes');
    // Resté ouvert depuis hier : il revient, sauf pendant un travail.
    await aller('/espace/stocks'); await toucher(o, 'Ajouter des poulets'); await o.jusqua(titre('Ajouter des poulets'));
    await garder('2020-01-01', '/espace/stocks'); await cache(true); await cache(false); await o.attendre(300); assert.equal(await ici(), '/espace/stocks', 'un panneau ouvert ne se ferme pas');
    await o.lire(`document.querySelector('.tir .ft button').click()`); await o.jusqua(`!document.querySelector('.tir')`);
    await cache(true); await cache(false); await o.jusqua(`location.pathname==='/espace'`);
    assert.deepEqual(s.recus.filter((x) => x.methode !== 'GET'), []);
  });
});

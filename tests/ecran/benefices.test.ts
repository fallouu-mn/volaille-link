import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { barres, bilan, bornes, calculer, classer, jourDakar, messageReste, plusJours, type Comptee } from '../../partage/metier.ts';
import type { Aujourdhui, Benefices, CommandeEspace, Dette } from '../../partage/modeles.ts';
import { CHROME, ouvrirNavigateur, servir, type Onglet } from './navigateur.ts';

// « Aujourd'hui » et « Bénéfices » dans un vrai navigateur, avec des réponses d'essai : ni base, ni internet.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : les bénéfices ne sont pas contrôlés';
const AUJ = jourDakar(), SEMAINE = { du: plusJours(AUJ, -6), au: AUJ };
/** `quand` : il y a combien de jours. */
const vente = (quand: number, quantite: number, fraisTransport: number, prixVente = 3500): Comptee => {
  const parts = [{ offreId: 1, quantite, prixEleveur: 3000, eleveurId: 1, nomEleveur: 'Modou', zone: 'Keur Massar', typeId: 1, nomType: 'Poulet de chair' }];
  return { ...calculer({ quantite, prixVente, livraisonClient: 0, fraisTransport, seuilAvance: 50, parts }), jour: plusJours(AUJ, -quand), quantite, fraisTransport, genre: 'PARTICULIER', parts };
};
const dette = (id: number, nom: string, telephone: string | null): Dette => ({ id, nom, telephone, reste: 17_500, livreeLe: new Date(Date.now() - 3 * 86_400_000).toISOString(), message: messageReste(nom, 'VL-0041', 5, plusJours(AUJ, -3), 17_500, 'fr') });
const DETTES = [dette(1, 'Awa Ndiaye', '+221770001122'), dette(2, 'Hôtel du Lac', '+221338112233'), dette(3, 'Client effacé', null), dette(4, 'Khady', '+221770001124'), dette(5, 'Moussa', '+221770001125'), dette(6, 'Pape', '+221770001126')];
const reponse = (l: Comptee[], dettes: Dette[] = [], avant = 0): Benefices => ({
  periode: 'semaine', bornes: SEMAINE, bilan: bilan(l), premiere: l.length ? '2025-01-02' : null, avant: { ...SEMAINE, memesJours: true, gagne: avant }, barres: barres('semaine', SEMAINE, l),
  classement: { poulets: classer('poulets', l), eleveurs: classer('eleveurs', l), clients: classer('clients', l) }, recu: l.length ? [{ moyen: 'WAVE', montant: 35_000 }] : [], resteAEncaisser: dettes.length * 17_500, dettes,
  commandes: l.map((c, i) => ({ id: i + 1, reference: `VL-000${i + 1}`, jour: c.jour, nom: `Client ${i + 1}`, nomType: 'Poulet de chair', poids: null, quantite: c.quantite, vente: c.total, eleveurs: c.coutEleveurs, transport: c.fraisTransport, gagne: c.marge })),
});
const JOUR: Aujourdhui = { demandes: [], aLivrer: [], aRegler: [], enAttente: [], aConfirmer: [], gagneCeMois: 0, pouletsCeMois: 0, semaine: [], gagneAvant: 0, fetes: [], feteActive: null, resteAEncaisser: 0, dettes: [], reserves: [] };
const REPONSES = { '/api/moi': { ok: true }, '/api/espace/offres': [], '/api/espace/eleveurs': [], '/api/espace/types': [], '/api/espace/photos': { disponibles: false }, '/api/espace/aujourdhui': JOUR,
  '/api/espace/reglages': { whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: [], adresseSite: null, rappelA: '07:30', cleNotifications: null }, '/api/espace/notifications': { appareils: 0 } };

let nav: Awaited<ReturnType<typeof ouvrirNavigateur>>;
before(async () => { if (!sauter) nav = await ouvrirNavigateur(); });
after(async () => { await nav?.fermer(); });

/** Ouvre un écran, fait les gestes, et vérifie qu'aucune erreur n'est passée. */
async function avec(l: number, h: number, chemin: string, plus: Record<string, unknown>, suite: (o: Onglet, s: Awaited<ReturnType<typeof servir>>) => Promise<void>): Promise<void> {
  const s = await servir({ ...REPONSES, ...plus }), o = await nav.onglet(l, h);
  try {
    await o.cmd('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'localStorage.clear()' });
    await o.cmd('Page.navigate', { url: `${s.adresse}${chemin}` }); await o.jusqua(`document.querySelector('.tb section.bloc')`); await o.lire('document.fonts.ready.then(()=>1)');
    await suite(o, s);
    assert.ok(await o.lire('document.documentElement.scrollWidth<=innerWidth'), `${l} px : la page déborde`);
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); s.fermer(); }
}
const BULLE = `(document.querySelector('.bulle.v')?.innerText??'').replace(/\\s+/g,' ')`, texte = (quoi: string) => `document.querySelector('${quoi}').innerText.replace(/\\s+/g,' ')`;
const presser = async (o: Onglet, key: string) => { for (const type of ['keyDown', 'keyUp']) await o.cmd('Input.dispatchKeyEvent', { type, key, code: key }); await o.attendre(60); };
const milieu = (n: number) => `(()=>{const b=document.querySelectorAll('.graph .b')[${n}].getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()`;

const VENTES = [vente(0, 10, 2000), vente(2, 60, 5000), vente(2, 4, 0), vente(5, 2, 9000)];

test('le graphique se lit à la souris, au doigt et avec les flèches, et « Voir les chiffres » dit la même chose', { skip: sauter }, async () => {
  for (const [l, h] of [[320, 700], [1280, 800]] as const) await avec(l, h, '/espace/benefices', { '/api/espace/benefices': reponse(VENTES) }, async (o) => {
    await o.lire(`document.querySelector('.graph').scrollIntoView({block:'center'})`); await o.attendre(100);
    // L'ordre des barres : il y a 5 jours (perte), il y a 2 jours, aujourd'hui.
    assert.equal(await o.lire(`document.querySelectorAll('.graph .b').length+' '+document.querySelectorAll('.graph .b.moins').length`), '3 1');
    const [x, y] = await o.lire<[number, number]>(milieu(1));
    if (l > 760) await o.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); else { await o.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await o.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    await o.jusqua(`document.querySelector('.bulle.v')`);
    assert.match(await o.lire<string>(BULLE), /27 000 F 64 poulets, 2 commandes$/);
    assert.ok(await o.lire(`(()=>{const b=document.querySelector('.bulle').getBoundingClientRect();return b.left>=0&&b.right<=innerWidth})()`), 'la bulle reste dans l’écran');
    await o.lire(`document.querySelector('.graph svg').focus()`); await presser(o, 'Escape'); assert.equal(await o.lire(BULLE), '');
    await presser(o, 'Home'); assert.match(await o.lire<string>(BULLE), /0 F Aucune livraison$/);
    await presser(o, 'ArrowRight'); assert.match(await o.lire<string>(BULLE), /−8 000 F 2 poulets, 1 commande$/);
    await presser(o, 'End'); assert.match(await o.lire<string>(BULLE), /3 000 F 10 poulets, 1 commande$/); await presser(o, 'ArrowRight'); assert.match(await o.lire<string>(BULLE), /3 000 F/, 'après la dernière, on y reste');
    await o.lire(`document.querySelector('.graph svg').blur()`); await o.jusqua(`!document.querySelector('.bulle.v')`);
    await o.lire(`document.querySelector('details summary').click()`);
    assert.deepEqual(await o.lire(`[...document.querySelectorAll('details tbody tr')].map(t=>[...t.cells].slice(1).map(c=>c.innerText.replace(/\\s/g,' ')).join('|'))`), ['2|−8 000 F', '64|27 000 F', '10|3 000 F']);
    assert.match(await o.lire<string>(`document.querySelector('.graph svg').getAttribute('aria-label')`), /^Bénéfice par jour\. Le plus haut : .*27\s000\sF\. Flèches pour lire chaque barre\.$/);
  });
});

test('les périodes, le classement, « Lui écrire » et le fichier pour Excel', { skip: sauter }, async () => {
  await avec(390, 844, '/espace/benefices', { '/api/espace/benefices': reponse(VENTES, DETTES, 11_000) }, async (o, s) => {
    const demande = () => o.lire<string>(`performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('/benefices?')).at(-1).split('?')[1]`), clic = (t: string) => o.lire(`[...document.querySelectorAll('.tb button')].find(b=>(b.ariaLabel??b.textContent)===${JSON.stringify(t)}).click()`);
    assert.equal(await demande(), `periode=mois&jour=${AUJ}`);
    assert.match(await o.lire<string>(texte('.hero .g')), /^Vous avez gagné 22 000 F \+100 % par rapport à .*, aux mêmes jours 76 poulets livrés, 4 commandes\. En moyenne, 289 F gagnés par poulet\.$/);
    assert.ok(await o.lire(`document.querySelector('[aria-label="Période d’après"]').disabled`), 'pas de futur');
    await clic('Période d’avant'); await o.attendre(200);
    const avant = new Date(Date.UTC(Number(AUJ.slice(0, 4)), Number(AUJ.slice(5, 7)) - 2, 1)).toISOString().slice(0, 10);
    assert.equal(await demande(), `periode=mois&jour=${avant}`);
    await clic('Année'); await o.attendre(200); assert.equal(await demande(), `periode=annee&jour=${AUJ}`); assert.equal(await o.lire(texte('.nav span')), AUJ.slice(0, 4));
    await clic('Semaine'); await o.attendre(200); assert.equal(await o.lire(`document.querySelector('.seg [aria-pressed=true]').textContent`), 'Semaine');
    await clic('Éleveurs'); assert.match(await o.lire<string>(texte('.rang')), /^Modou 22 000 F Keur Massar, 76 poulets, 289 F par poulet$/);
    await clic('Clients'); assert.match(await o.lire<string>(texte('.rang')), /^Familles 22 000 F/);
    // Un mobile : WhatsApp avec le message prêt. Un fixe : appeler. Un client effacé : rien.
    const liens = await o.lire<[string, string][]>(`[...document.querySelectorAll('.li')].slice(0,4).map(l=>{const a=l.querySelector('a');return a?[a.textContent,a.href]:['','']})`);
    assert.deepEqual(liens.map(([t]) => t), ['Lui écrire', 'Appeler', '', 'Lui écrire']);
    const message = new URL(liens[0]![1]);
    assert.deepEqual([message.host + message.pathname, message.searchParams.get('text')], ['wa.me/221770001122', DETTES[0]!.message]);
    assert.match(await o.lire<string>(`[...document.querySelectorAll('summary')].at(-1).textContent`), /^Voir les 2 autres$/);
    await o.lire(`(()=>{const c=URL.createObjectURL;URL.createObjectURL=b=>{b.text().then(t=>{window.__csv=t});return c(b)};HTMLAnchorElement.prototype.click=function(){window.__nom=this.download}})()`);
    await clic('Télécharger pour Excel'); await o.jusqua('window.__csv');
    assert.equal((await o.lire<string>('window.__csv')).split('\r\n').length, 5); assert.equal(await o.lire('window.__nom'), `benefices-du-${SEMAINE.du}-au-${SEMAINE.au}.csv`);
    assert.deepEqual(s.recus.filter((r) => r.methode !== 'GET'), [], 'regarder ne change rien');
  });
});

test('vide, une perte et de très gros montants, à 320 px', { skip: sauter }, async () => {
  await Promise.all([
    avec(320, 700, '/espace/benefices', { '/api/espace/benefices': reponse([]) }, async (o) => {
      assert.match(await o.lire<string>(texte('.suite')), /^Vous avez gagné 0 F 0 poulet livré, 0 commande\. Où va l’argent des ventes Aucune livraison sur cette période\./);
      assert.equal(await o.lire(`document.querySelectorAll('.graph,.delta,.part').length`), 0);
      assert.ok(await o.lire(`[...document.querySelectorAll('.tt button,.nav button')].every(b=>b.disabled)`), 'ni fichier vide, ni période vide');
    }),
    avec(320, 700, '/espace/benefices', { '/api/espace/benefices': reponse([vente(1, 2, 9000)], [], 5000) }, async (o) => {
      assert.match(await o.lire<string>(texte('.hero .g')), /^Vous avez perdu 8 000 F .*, aux mêmes jours : 5 000 F gagnés 2 poulets livrés, 1 commande\. En moyenne, 4 000 F perdus par poulet\.$/);
      assert.equal(await o.lire(`getComputedStyle(document.querySelector('.hero .n')).color`), 'rgb(179, 32, 26)');
      assert.match(await o.lire<string>(texte('.suite > .bloc')), /Aucun bénéfice pour le moment/);
      assert.match(await o.lire<string>(texte('.suite')), /Ce qui vous coûte le plus/); assert.doesNotMatch(await o.lire<string>(texte('.suite')), /Ce qui vous rapporte le plus/);
    }),
    avec(320, 700, '/espace/benefices', { '/api/espace/benefices': reponse([vente(0, 90_000, 9_000_000, 950_000), vente(3, 80_000, 0, 990_000)]) }, async (o) => {
      assert.ok(await o.lire(`[...document.querySelectorAll('.tb .n,.tb .tot,.graph text')].every(e=>{const b=e.getBoundingClientRect(),c=e.closest('.bloc,.g').getBoundingClientRect();return b.left>=c.left&&b.right<=c.right})`), 'aucun chiffre ne sort de son bloc');
    }),
  ]);
});

test('« Perdu en 7 jours » : le montant sans signe, et les gains d’à côté se disent', { skip: sauter }, async () => {
  await avec(390, 844, '/espace', { '/api/espace/aujourdhui': { ...JOUR, semaine: barres('semaine', SEMAINE, [vente(1, 2, 9000)]), gagneAvant: 4000, gagneCeMois: 12_000, pouletsCeMois: 9 } }, async (o) => {
    assert.match(await o.lire<string>(`[...document.querySelectorAll('.tb .bloc')].find(b=>/en 7 jours/.test(b.querySelector('h2')?.textContent)).innerText.replace(/\\s+/g,' ')`), /^Perdu en 7 jours 8 000 F Les 7 jours d’avant : 4 000 F gagnés .*Depuis le début du mois : 12 000 F gagnés, 9 poulets livrés\.$/);
  });
});

test('aujourd’hui : répondre au premier, « C’est livré » d’un appui, et ajouter des poulets', { skip: sauter }, async () => {
  const c: CommandeEspace = { id: 1, reference: 'VL-0001', clientId: 1, nom: 'Mariama Sy', nomClient: 'Mariama Sy', telephone: '+221770001122', genre: 'PARTICULIER', origine: 'SITE', exemple: false, typeId: 1, nomType: 'Poulet du pays', poids: null, quantite: 5, pretACuire: true, occasion: null, lieu: 'Mermoz', region: 'DAKAR', dateSouhaitee: AUJ, arrivageLe: null, statut: 'CONFIRMEE', prixVente: 4500, livraisonClient: 0, livraisonOfferte: false, fraisTransport: 2500, seuilAvance: 50,
    creeLe: new Date(Date.now() - 2 * 3_600_000 - 5000).toISOString(), confirmeeLe: null, livreeLe: null, annuleeLe: null, reserveeSurId: null, version: 7, parts: [], sommes: [], reglements: [], total: 22_500, coutEleveurs: 0, marge: 0, avance: 0, quantiteRepartie: 5, repartitionComplete: true, recu: 0, reste: 22_500, avanceManquante: 0, aRegler: 0 };
  const demande = (id: number): CommandeEspace => ({ ...c, id, clientId: id, nom: `Client ${id}`, statut: 'NOUVELLE' }), jour = { ...JOUR, demandes: [demande(2), demande(3)], aLivrer: [c, { ...c, id: 4, nom: 'Khady', fraisTransport: 0, reste: 0, dateSouhaitee: plusJours(AUJ, -1) }], semaine: barres('semaine', SEMAINE, VENTES), dettes: DETTES.slice(0, 1), resteAEncaisser: 17_500 };
  await avec(390, 844, '/espace', { '/api/espace/eleveurs': [{ id: 1, nom: 'Modou', telephone: null, adresse: null, zone: 'Keur Massar', notes: null, actif: true, poulets: 0, exemple: false }], '/api/espace/aujourdhui': jour, '/api/espace/commandes/1/livrer': { action: 9, commande: { ...c, statut: 'LIVREE' }, probleme: null }, '/api/espace/commandes/4/livrer': { action: 10, commande: { ...c, id: 4, statut: 'TERMINEE' }, probleme: null }, '/api/espace/commandes/2': { commande: demande(2), offres: [], arrivage: null } }, async (o, s) => {
    assert.match(await o.lire<string>(texte('.une')), /^2 clients attendent votre prix Le premier a écrit il y a 2 heures\. Répondre au premier$/);
    const livrer = `[...document.querySelectorAll('.tb .bloc')].find(b=>b.querySelector('h2').textContent==='À livrer aujourd’hui')`;
    assert.match(await o.lire<string>(`${livrer}.innerText.replace(/\\s+/g,' ')`), /Mariama Sy 5 poulets du pays, prêts à cuire Mermoz 22 500 F à recevoir C’est livré .* Prévue hier Déjà payé C’est livré$/);
    assert.match(await o.lire<string>(`document.querySelector('.tete').innerText.replace(/\\s+/g,' ')`), /^Gagné en 7 jours 22 000 F Les 7 jours d’avant : 0 F/);
    await o.lire(`${livrer}.querySelector('.bt').click()`); await o.jusqua(`document.querySelector('.toast.la button')`);
    const envois = s.recus.filter((r) => r.methode === 'POST');
    assert.deepEqual(envois.map((r) => [r.chemin, r.corps]), [['/api/espace/commandes/1/livrer', '{"version":7}']], 'une seule fois, avec « Annuler »');
    // Le transport n'a pas été écrit : il est demandé avant, et rien ne part sans réponse.
    const transport = async () => { await o.jusqua(`!${livrer}.querySelectorAll('.bt')[1].disabled`); await o.lire(`${livrer}.querySelectorAll('.bt')[1].click()`); await o.jusqua(`document.querySelector('.tir .transport')`); }, partis = () => s.recus.filter((r) => r.methode === 'POST' && r.chemin.endsWith('/4/livrer')).map((r) => r.corps);
    await transport(); assert.equal(await o.lire(texte('.tir h2')), 'Livré à Khady'); assert.match(await o.lire<string>(texte('.tir .transport')), /^Combien a coûté le transport, en F \? .*Écrivez le coût Livré, le transport n’a rien coûté$/);
    assert.ok(await o.lire(`document.querySelector('.tir .transport .btn').disabled`)); assert.deepEqual(partis(), []);
    await o.lire(`(()=>{const e=document.querySelector('.tir .transport input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'1500');for(const q of ['input','change'])e.dispatchEvent(new Event(q,{bubbles:true}))})()`);
    await o.jusqua(`document.querySelector('.tir .transport .btn').textContent.replace(/\\s/g,' ')==='Livré, transport 1 500 F'`); await o.lire(`document.querySelector('.tir .transport .btn').click()`); await o.jusqua(`!document.querySelector('.tir')`);
    await transport(); await o.lire(`document.querySelector('.tir .transport .link').click()`); await o.jusqua(`!document.querySelector('.tir')`);
    assert.deepEqual(partis(), ['{"version":7,"fraisTransport":1500}', '{"version":7,"fraisTransport":0}'], 'zéro reste possible, dit par Babacar');
    await o.lire(`document.querySelector('.une .btn').click()`); await o.jusqua(`document.querySelector('.tir h2')?.textContent==='Client 2'`);
    await o.lire(`document.querySelector('.tir .x,.tir [aria-label="Fermer"]').click()`); await o.jusqua(`!document.querySelector('.tir')`);
    await o.lire(`document.querySelector('.tb .bt.o').click()`); await o.jusqua(`location.pathname==='/espace/stocks'&&document.querySelector('.tir h2')?.textContent==='Ajouter des poulets'`);
    assert.equal(await o.lire('history.state?.usr??null'), null, 'revenir en arrière ne rouvre rien');
    await o.lire(`document.body.insertAdjacentHTML('beforeend','<p class="tb"></p>')`);
  });
});

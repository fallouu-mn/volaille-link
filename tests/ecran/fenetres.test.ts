import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import sharp from 'sharp';
import type { Accueil } from '../../partage/modeles.ts';
import { CHROME, ouvrirNavigateur, servir, type Onglet } from './navigateur.ts';

// En décembre 2026, sur un iPhone, le formulaire s'est ouvert une fois en carte blanche, vide. Jamais reproduit ici : la cause n'est pas prouvée.
// Par prudence, ce qui défile ne bouge plus à l'ouverture. Ces essais le vérifient dans Chrome ; ils ne remplacent pas un vrai iPhone.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : les fenêtres ne sont pas contrôlées';
const type = (id: number) => ({ id, nomFr: `Type ${id}`, nomWo: `Type ${id}`, descriptionFr: null, descriptionWo: null, photoUrl: null, rare: false, masque: false });
const ACCUEIL: Accueil = { disponibles: 0, whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: ['WAVE'], types: [type(1), type(2)], fete: null, vocalUrl: null, vocalTexteFr: null, vocalTexteWo: null, experience: null, photoUrl: null, visageUrl: null, photoTravailUrl: null, photoLivraisonUrl: null, avis: [] };
const fete = { code: 'KORITE', nomFr: null, nomWo: null, texteFr: null, texteWo: null, jour: null, confirmee: false, active: false, rappelJours: 30 };
const BABACAR = { photoUrl: null, photoTravailUrl: null, photoLivraisonUrl: null, vocal: null, depuis: null };
const REPONSES = { '/api/public/accueil': ACCUEIL, '/api/public/offres': [], '/api/public/version': { version: 'a' }, '/api/moi': { ok: true }, '/api/espace/offres': [], '/api/espace/eleveurs': [{ id: 1, nom: 'Modou', telephone: null, adresse: null, zone: 'Rufisque', notes: null, actif: true, poulets: 0, exemple: false }], '/api/espace/babacar': BABACAR,
  '/api/espace/aujourdhui': { demandes: [], aLivrer: [], aRegler: [], enAttente: [], aConfirmer: [], gagneCeMois: 0, pouletsCeMois: 0, semaine: [], gagneAvant: 0, fetes: [], feteActive: null, resteAEncaisser: 0, dettes: [], reserves: [] }, '/api/espace/types': [type(1)], '/api/espace/photos': { disponibles: false }, '/api/espace/fetes': [fete],
  '/api/espace/reglages': { whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: [], adresseSite: null, rappelA: '07:30', cleNotifications: null }, '/api/espace/notifications': { appareils: 0 }, '/api/espace/avis': { avis: [], aDemander: [] } };

let nav: Awaited<ReturnType<typeof ouvrirNavigateur>>, site: Awaited<ReturnType<typeof servir>>;
before(async () => { if (!sauter) [nav, site] = await Promise.all([ouvrirNavigateur(), servir(REPONSES)]); });
after(async () => { site?.fermer(); await nav?.fermer(); });

const IMAGE = `new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`;
/** Ce qui défile, ou ce qui le contient, et qui bouge, part d'ailleurs ou se fond en ce moment. Vide : rien. */
const BOUGE = `(()=>{const defile=[...document.querySelectorAll('dialog[open],dialog[open] *,#tiroirs *')].filter(e=>/auto|scroll/.test(getComputedStyle(e).overflowY)&&e.getBoundingClientRect().height>150),mal=[];
for(const d of defile)for(let e=d;e&&e!==document.body;e=e.parentElement){const s=getComputedStyle(e),nom=e.className||e.tagName;if(e.getAnimations().length)mal.push(nom+' est animé');if(s.transform!=='none'||s.translate!=='none')mal.push(nom+' est décalé');if(s.opacity!=='1')mal.push(nom+' est transparent')}
return defile.length?mal.join(', '):'aucune fenêtre'})()`;
/** Le premier élément trouvé se voit : à l'écran, opaque, rien dessus. Il est amené au milieu, comme avec le doigt. Rend sa place. */
const place = (q: string) => `(async()=>{const e=document.querySelector(${JSON.stringify(q)});if(!e)return 'absent';e.scrollIntoView({block:'center',behavior:'instant'});await ${IMAGE};const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,d=document.elementFromPoint(x,y);
if(r.width<20||r.height<10||r.left<0||r.right>innerWidth+1||y<0||y>innerHeight)return 'hors de l’écran';if(!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))return 'invisible';if(!d||!(e.contains(d)||d.contains(e)&&e.closest('.corps,.tir,.apercu-fete')===d.closest('.corps,.tir,.apercu-fete')))return 'caché';
return{x:Math.max(0,r.left),y:Math.max(0,r.top),width:Math.min(r.width,innerWidth-r.left),height:Math.min(r.height,innerHeight-Math.max(0,r.top)),scale:1}})()`;
/** Et l'image le montre : une carte blanche n'a qu'une couleur, quoi que dise la page. */
async function seVoit(o: Onglet, q: string, dire: string): Promise<void> {
  const p = await o.lire<string | object>(place(q));
  assert.equal(typeof p, 'object', `${dire}, ${q} : ${String(p)}`);
  const { data } = await o.cmd('Page.captureScreenshot', { format: 'png', clip: p }), s = await sharp(Buffer.from(data, 'base64')).greyscale().stats();
  assert.ok(s.channels[0]!.max - s.channels[0]!.min > 90, `${dire}, ${q} : rien n’est dessiné`);
}
const PARTIES = ['#f-titre', 'dialog[open] .types button', 'dialog[open] .choix > *', 'dialog[open] #f-q', 'dialog[open] .envoyer'];
const PAGES = [['/', '.dispo button.btn'], ['/poulets', '.vide button.btn']] as const;
const FERMER = `document.querySelector('dialog[open] .ft button').click()`;

for (const l of [320, 390]) test(`le formulaire s’ouvre et se ferme dix fois sur chaque page : titre, choix et bouton visibles à chaque fois, ${l} px`, { skip: sauter }, async () => {
  const o = await nav.onglet(l, 700);
  await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: `sessionStorage.setItem('vl-vu','1')` });
  try {
    for (const [page, bouton] of PAGES) {
      await o.cmd('Page.navigate', { url: site.adresse + page }); await o.jusqua(`document.querySelector(${JSON.stringify(bouton)})`);
      for (let fois = 1; fois <= 10; fois++) {
        const dire = `${page}, ${l} px, fois ${fois}`;
        await o.lire(`document.querySelector(${JSON.stringify(bouton)}).click()`); await o.jusqua(`document.querySelector('dialog[open] .corps')`);
        // Tout de suite, pendant que les feuilles de couleur montent encore.
        assert.equal(await o.lire(BOUGE), '', dire);
        if (fois === 1) assert.deepEqual(await o.lire(`document.getAnimations().map(a=>a.animationName).filter(n=>/^(feuille|voile)/.test(n)).sort()`), ['feuille1', 'feuille2', 'voile'], `${dire} : les feuilles et le fond bougent toujours`);
        for (const q of PARTIES) await seVoit(o, q, dire);
        await o.lire(FERMER); await o.jusqua(`!document.querySelector('dialog')`);
      }
    }
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); }
});

// Une animation qui ne démarre jamais reste à sa première image : tout doit déjà se lire.
const FIGE = `document.addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent='*,*::before,*::after,::backdrop{animation-play-state:paused!important;animation-delay:0s!important}';document.head.append(s)});for(const k of ['vl-vu','vl-espace-vu'])sessionStorage.setItem(k,'1')`;
test('le formulaire se lit même si aucune animation ne démarre', { skip: sauter }, async () => {
  for (const l of [320, 390, 1280]) {
    const o = await nav.onglet(l, 700);
    await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: FIGE });
    for (const [page, bouton] of PAGES) {
      await o.cmd('Page.navigate', { url: site.adresse + page }); await o.jusqua(`document.querySelector(${JSON.stringify(bouton)})`);
      await o.lire(`document.querySelector(${JSON.stringify(bouton)}).click()`); await o.jusqua(`document.querySelector('dialog[open] .corps')`);
      assert.ok(await o.lire(`document.getAnimations().some(a=>a.animationName==='feuille1'&&a.playState==='paused')`), 'l’essai arrête bien les animations');
      for (const q of PARTIES) await seVoit(o, q, `${page}, ${l} px, sans animation`);
    }
    await o.fermer();
  }
});

const dit = (t: string) => `[...document.querySelectorAll('.zone button')].find(b=>(b.getAttribute('aria-label')??b.textContent).startsWith(${JSON.stringify(t)}))`;
test('l’espace de Babacar : aucun panneau ne bouge à l’ouverture, et chacun se lit même sans animation', { skip: sauter }, async () => {
  for (const [l, prepare] of [[320, ''], [390, ''], [390, FIGE], [1280, '']] as const) {
    const o = await nav.onglet(l, 760);
    await o.cmd('Page.addScriptToEvaluateOnNewDocument', { source: prepare || `for(const k of ['vl-vu','vl-espace-vu'])sessionStorage.setItem(k,'1')` });
    for (const [page, bouton, fenetre, parties] of [['/espace/stocks', 'Ajouter des poulets', '.tir', ['.tir h2', '.tir form label span, .tir form .lab', '.tir form .btn']], ['/espace/reglages', 'Voir comme un client', '.apercu-fete', ['.apercu-fete b', '.apercu-fete .note-f', '.apercu-fete .fermer-f']]] as const) {
      await o.cmd('Page.navigate', { url: site.adresse + page }); await o.jusqua(`${dit(bouton)}&&!document.querySelector('.rideau')`).catch(async () => { await o.jusqua(dit(bouton)); });
      for (let fois = 1; fois <= (prepare ? 1 : 5); fois++) {
        const dire = `${page}, ${l} px${prepare && ', sans animation'}, fois ${fois}`;
        await o.lire(`${dit(bouton)}.click()`); await o.jusqua(`document.querySelector('${fenetre}')`);
        assert.equal(await o.lire(BOUGE), '', dire);
        for (const q of parties) await seVoit(o, q, dire);
        await o.lire(`document.querySelector('${fenetre} [aria-label=Fermer],${fenetre} .fermer-f').click()`); await o.jusqua(`!document.querySelector('${fenetre}')`);
      }
    }
    assert.deepEqual(o.erreurs, []); await o.fermer();
  }
});

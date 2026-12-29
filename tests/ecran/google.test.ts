import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Accueil, OffrePublique } from '../../partage/modeles.ts';
import { entreprise, PAGES, pageFiche } from '../../partage/pages.ts';
import { TEXTES } from '../../partage/textes.ts';
import { CHROME, ouvrirNavigateur, servir } from './navigateur.ts';

// Google ouvre la page comme un vrai navigateur : le titre et les informations d'entreprise se lisent après le chargement.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : les titres ne sont pas contrôlés';
const OFFRE: OffrePublique = { id: 1, typeId: 1, nomFr: 'Poulet de chair', nomWo: 'Ginaaru yàpp', zone: 'Keur Massar', poids: null, stock: 40, stockReference: 40, photoUrl: null, photoIllustration: false, disponibleLe: null, stockVerifieLe: new Date().toISOString(), ageSemaines: null, sexe: null };
const ACCUEIL: Accueil = { disponibles: 40, whatsapp: '+221770001122', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: ['WAVE'], types: [{ id: 1, nomFr: 'Poulet de chair', nomWo: 'Ginaaru yàpp', descriptionFr: null, descriptionWo: null, photoUrl: null, rare: false }], fete: null, vocalUrl: null, vocalTexteFr: null, vocalTexteWo: null, experience: null, photoUrl: null, visageUrl: null, photoTravailUrl: null, photoLivraisonUrl: null, avis: [] };

let nav: Awaited<ReturnType<typeof ouvrirNavigateur>>;
before(async () => { if (!sauter) nav = await ouvrirNavigateur(); });
after(async () => { await nav?.fermer(); });

test('le titre de chaque page, en français et en wolof, et les informations d’entreprise sur l’accueil', { skip: sauter }, async () => {
  const s = await servir({ '/api/public/accueil': ACCUEIL, '/api/public/offres': [OFFRE], '/api/public/version': { version: 'a' } }), o = await nav.onglet(390, 800);
  const ouvrir = async (chemin: string, titre: string) => { await o.cmd('Page.navigate', { url: s.adresse + chemin }); await o.jusqua(`location.pathname==='${chemin}'&&document.title===${JSON.stringify(`${titre} | Volaille Link`)}`); };
  const infos = () => o.lire<string[]>(`[...document.querySelectorAll('script[type="application/ld+json"]')].map(e=>e.textContent)`);
  try {
    await o.cmd('Storage.clearDataForOrigin', { origin: s.adresse, storageTypes: 'local_storage' });
    for (const [chemin, p] of [...Object.entries(PAGES), ['/offre/1', pageFiche('Poulet de chair')] as const]) await ouvrir(chemin, p.titre);
    assert.deepEqual(await infos(), [], 'seulement sur l’accueil');
    await ouvrir('/', PAGES['/'].titre); await o.jusqua(`document.querySelector('script[type="application/ld+json"]')`);
    const lues = await infos(); assert.equal(lues.length, 1); assert.deepEqual(JSON.parse(lues[0]!), entreprise(ACCUEIL, s.adresse));
    await o.lire(`localStorage.setItem('vl-langue','wo')`);
    for (const [chemin, titre] of [['/', TEXTES.titre[1]], ['/poulets', TEXTES.n_poulets_h[1]], ['/offre/1', 'Ginaaru yàpp']] as const) await ouvrir(chemin, titre);
    await o.lire(`localStorage.removeItem('vl-langue')`);
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); s.fermer(); }
});

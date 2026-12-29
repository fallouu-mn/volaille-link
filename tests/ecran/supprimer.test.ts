import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { CHROME, ouvrirNavigateur, servir } from './navigateur.ts';

// « Supprimer » dans l'espace, avec des réponses d'essai : ni base, ni internet.
const sauter = CHROME ? false : 'Chrome est introuvable sur ce PC : la suppression n’est pas contrôlée';
const LA = new Date().toISOString();
const offre = { id: 1, typeId: 1, nomType: 'Poulet de chair', eleveurId: 1, nomEleveur: 'Modou', zone: 'Keur Massar', eleveurActif: true, poids: null, stock: 60, stockReference: 60, prixEleveur: 3000, prixVente: 3500, photoUrl: '/logo.svg', photoIllustration: false, ageSemaines: null, sexe: null, note: null, visible: true,
  disponibleLe: null, stockVerifieLe: LA, exemple: false, demandes: 0, gardes: 0, reservations: 0, compteLe: null, prevus: null, arrives: null, attentes: 0, enVente: true };
const eleveur = (id: number, nom: string) => ({ id, nom, telephone: null, adresse: null, zone: 'Keur Massar', notes: null, actif: true, poulets: 60, exemple: false });
const COMMANDE = { id: 3, reference: 'VL-0003', clientId: 1, nom: 'Awa', nomClient: 'Awa', telephone: '+221770001122', genre: 'PARTICULIER', origine: 'SITE', exemple: false, typeId: 1, nomType: 'Poulet de chair', quantite: 4, pretACuire: false, occasion: null, lieu: 'Yoff', region: 'DAKAR', dateSouhaitee: null, arrivageLe: null,
  statut: 'NOUVELLE', prixVente: 3500, livraisonClient: 0, livraisonOfferte: false, fraisTransport: 0, seuilAvance: 50, creeLe: LA, confirmeeLe: null, livreeLe: null, annuleeLe: null, reserveeSurId: null, version: 1, parts: [], sommes: [], reglements: [], total: 14000, coutEleveurs: 0, marge: 14000, avance: 0, quantiteRepartie: 0, repartitionComplete: false, recu: 0, reste: 14000, avanceManquante: 0, aRegler: 0 };
const PHRASE = 'Son lot (60 poulets) quitte aussi le site et vos stocks. Il n’a jamais servi à une commande : il est effacé pour de bon.';
const REPONSES = { '/api/moi': { ok: true }, '/api/espace/offres': [offre], '/api/espace/eleveurs': [eleveur(1, 'Modou'), eleveur(2, 'Fatou')], '/api/espace/types': [{ id: 1, nomFr: 'Poulet de chair', nomWo: null }], '/api/espace/photos': { disponibles: true },
  '/api/espace/reglages': { whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: [], adresseSite: null, rappelA: '07:30', cleNotifications: null },
  '/api/espace/aujourdhui': { demandes: [], aLivrer: [], aRegler: [], enAttente: [], aConfirmer: [], gagneCeMois: 0, pouletsCeMois: 0, semaine: [], gagneAvant: 0, fetes: [], feteActive: null, resteAEncaisser: 0, dettes: [], reserves: [] },
  '/api/espace/eleveurs/1/suppression': { possible: true, phrase: PHRASE, commandes: [] }, '/api/espace/eleveurs/1/supprimer': { action: null },
  '/api/espace/eleveurs/2/suppression': { possible: false, phrase: 'Ses poulets sont dans une commande en cours. Livrez-la ou annulez-la d’abord.', commandes: [{ id: 3, reference: 'VL-0003', nom: 'Awa' }] },
  '/api/espace/offres/1/suppression': { possible: true, phrase: 'Ce lot quitte le site et vos stocks.', commandes: [] }, '/api/espace/offres/1/supprimer': { action: null }, '/api/espace/offres/1': { action: 5 },
  '/api/espace/commandes/3': { commande: COMMANDE, offres: [], arrivage: null }, '/api/espace/commandes/3/suppression': { possible: true, phrase: 'Aucun argent n’est noté : elle est effacée pour de bon.', commandes: [] }, '/api/espace/commandes/3/supprimer': { action: null } };

let nav: Awaited<ReturnType<typeof ouvrirNavigateur>>, site: Awaited<ReturnType<typeof servir>>;
before(async () => { if (!sauter) [nav, site] = await Promise.all([ouvrirNavigateur(), servir(REPONSES)]); });
after(async () => { site?.fermer(); await nav?.fermer(); });
const envois = () => site.recus.filter((r) => r.methode !== 'GET').map((r) => `${r.methode} ${r.chemin}`);

for (const [l, h] of [[320, 640], [390, 844], [1280, 800]] as const) test(`« Supprimer » : dit d’abord ce qui va se passer, en rouge, puis le fait, ${l} px`, { skip: sauter }, async () => {
  const o = await nav.onglet(l, h), bouton = (t: string) => `[...document.querySelectorAll('button')].find(b=>b.textContent.startsWith(${JSON.stringify(t)})&&!b.disabled)`;
  const toucher = async (t: string) => { await o.jusqua(bouton(t)); await o.lire(`${bouton(t)}.click()`); };
  const aller = (page: string) => o.cmd('Page.navigate', { url: `${site.adresse}/espace/${page}` });
  const texte = () => o.lire<string>(`document.querySelector('.tir').innerText`);
  try {
    site.recus.length = 0;
    // L'éleveur. Un premier appui montre, « Non » ne fait rien.
    await aller('eleveurs'); await toucher('Modou'); await toucher('Supprimer cet éleveur'); await o.jusqua(`document.querySelector('.tir .rouge')`);
    assert.ok((await texte()).includes(PHRASE));
    // Le vrai rouge, une fois le bouton prêt.
    await o.jusqua(`document.querySelector('.tir .rouge:not(:disabled)')&&getComputedStyle(document.querySelector('.tir .rouge')).backgroundColor==='rgb(179, 32, 26)'`);
    assert.ok(await o.lire(`[...document.querySelectorAll('.tir .sur button')].every(b=>{const r=b.getBoundingClientRect();return r.height>=44&&r.left>=0&&r.right<=innerWidth})&&document.querySelector('.tir').scrollWidth<=document.querySelector('.tir').clientWidth`), `${l} px`);
    await toucher('Non, garder');
    assert.deepEqual(envois(), []);
    await toucher('Supprimer cet éleveur'); await toucher('Oui, supprimer'); await o.jusqua(`!document.querySelector('.tir')`);
    assert.deepEqual(envois(), ['POST /api/espace/eleveurs/1/supprimer']);
    // Celui qui a une commande en cours : pas de bouton rouge, mais la commande à ouvrir.
    await toucher('Fatou'); await toucher('Supprimer cet éleveur'); await o.jusqua(bouton('Ouvrir VL-0003'));
    assert.deepEqual([await o.lire(`document.querySelectorAll('.tir .rouge').length`), /Livrez-la ou annulez-la d’abord/.test(await texte())], [0, true]);
    await toucher('Ouvrir VL-0003'); await o.jusqua(`document.querySelector('.tete-c')`);
    assert.equal(await o.lire(`document.querySelectorAll('.tir').length`), 1, 'un seul panneau à la fois');
    // La demande, sans argent noté.
    await toucher('Supprimer cette demande'); await toucher('Oui, supprimer'); await o.jusqua(`!document.querySelector('.tete-c')`);
    // Le lot et sa photo.
    await aller('stocks'); await toucher('Modifier'); await toucher('Supprimer la photo'); await toucher('Oui, supprimer'); await o.jusqua(`!document.querySelector('.tir')`);
    await toucher('Modifier'); await toucher('Supprimer ces poulets'); await toucher('Oui, supprimer'); await o.jusqua(`!document.querySelector('.tir')`);
    assert.deepEqual(envois().slice(1), ['POST /api/espace/commandes/3/supprimer', 'PATCH /api/espace/offres/1', 'POST /api/espace/offres/1/supprimer']);
    assert.deepEqual(o.erreurs, []);
  } finally { await o.fermer(); }
});

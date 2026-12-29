import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { accordFete, empeche, enCours, FETES, jourDeFete, nomFete, rappelFete, texteFete, titreFete } from '../partage/fetes.ts';
import { barres, bilan, bornes, calculer, classer, decaler, devinerRegion, francs, estFixe, jourDakar, lienWhatsApp, manquePourPrix, messageClient, messagePrix, normaliserNumero, normaliserNumeroClient, partagerMarge, periodeAvant, PERIODES, plusJours, peutPasserA, repartir, resteAReserver, stockRetire, suivrePaiement, type Commande, etatOffre } from '../partage/metier.ts';
import type { CodeFete } from '../partage/modeles.ts';
import { nomOccasion, OCCASIONS, TEXTES } from '../partage/textes.ts';
import { NUMERO_REFUSE } from '../serveur/refus.ts';
import { pourExcel } from '../site/src/espace/excel.ts';
import { numero } from '../site/src/espace/mots.ts';
import { ditGenre, dureeAvis, enNumero, sansGuillemets } from '../site/src/public/mots.ts';

const simple = (quantite: number, plus: Partial<Commande> = {}): Commande => ({
  quantite, prixVente: 3500, livraisonClient: 0, fraisTransport: 5000, seuilAvance: 50, parts: [{ offreId: 1, quantite, prixEleveur: 3000 }], ...plus,
});

test('exemple du cahier des charges : 50 poulets', () => {
  const k = calculer(simple(50));
  assert.equal(k.total, 175_000);
  assert.equal(k.marge, 20_000);
  assert.equal(k.avance, 87_500);
});
test('pas d’avance pour 49 poulets', () => assert.equal(calculer(simple(49)).avance, 0));
test('une avance impaire est arrondie au franc supérieur', () => assert.equal(calculer(simple(51, { prixVente: 3501 })).avance, 89_276));
test('une très petite commande peut faire perdre de l’argent', () => assert.equal(calculer(simple(1)).marge, -4500));
test('quantité ou montant incorrect refusé', () => {
  for (const q of [0, -1, 1.5, Number.NaN]) assert.throws(() => calculer(simple(q)), RangeError);
  assert.throws(() => calculer(simple(2, { fraisTransport: -1 })), RangeError);
});
test('300 poulets chez plusieurs éleveurs : bon type d’abord, puis le moins cher', () => {
  const parts = repartir(300, 10, [
    { offreId: 1, typeId: 10, disponible: 200, prixEleveur: 3000 }, { offreId: 2, typeId: 10, disponible: 90, prixEleveur: 2900 },
    { offreId: 3, typeId: 20, disponible: 500, prixEleveur: 2000 }, { offreId: 4, typeId: 10, disponible: 0, prixEleveur: 100 }]);
  assert.deepEqual(parts.map((p) => [p.offreId, p.quantite]), [[2, 90], [1, 200], [3, 10]]);
  assert.equal(calculer(simple(300, { parts })).repartitionComplete, true);
});
test('stock insuffisant : répartition incomplète', () =>
  assert.equal(calculer(simple(300, { parts: repartir(300, 1, [{ offreId: 1, typeId: 1, disponible: 120, prixEleveur: 1 }]) })).repartitionComplete, false));
test('passages de statut', () => {
  assert.ok(peutPasserA('NOUVELLE', 'CONFIRMEE') && peutPasserA('CONFIRMEE', 'ANNULEE'));
  assert.ok(!peutPasserA('NOUVELLE', 'LIVREE') && !peutPasserA('LIVREE', 'ANNULEE') && !peutPasserA('TERMINEE', 'NOUVELLE'));
  assert.ok(stockRetire('LIVREE') && !stockRetire('AVANCE_ATTENDUE'));
});
test('livraison gratuite dans la région de Dakar', () => {
  for (const l of ['Almadies, Dakar', 'Sacré-Cœur 3', 'keur massar', 'GUÉDIAWAYE', 'Point E', 'Patte d’Oie', 'Cambérène', 'Maristes', 'HLM 5', 'Ouest Foire', 'Tivaouane Peulh', 'Avenue de Thiès, Dakar']) assert.equal(devinerRegion(l), 'DAKAR', l);
  for (const l of ['Saly, Mbour', 'Thiès', 'Ziguinchor', 'Ngaye Mékhé', 'HLM, Thiès', 'Médina Baye, Kaolack', 'Tivaouane', '']) assert.equal(devinerRegion(l), 'AUTRE_REGION', l);
});
test('numéros sénégalais', () => {
  for (const n of ['77 483 63 90', '+221 77 483 63 90', '00221774836390', '221774836390', '77-483-63-90']) assert.equal(normaliserNumero(n), '+221774836390', n);
  for (const n of ['33 800 00 00', '77 483 63', 'abc', '']) assert.equal(normaliserNumero(n), null, n);
});
test('message du client dans les deux langues, sans prix', () => {
  const d = { reference: 'VL-0042', quantite: 50, type: 'Poulet de chair', pretACuire: true, zone: 'Keur Massar', nom: 'Le Baobab', telephone: '77 000 00 00',
    lieu: 'Almadies', region: 'DAKAR', date: '2027-01-08', avance: true, genre: 'Restaurant', arrivage: null, occasion: null, poids: null, libre: false } as const;
  const fr = messageClient(d, 'fr');
  assert.match(fr, /Livraison : Almadies \(gratuite\)\nDate : 08\/01\/2027\nJ’ai noté/);
  assert.match(fr, /Nom : Le Baobab \(restaurant\)/);
  assert.doesNotMatch(fr, /\d F\b|Arrivage/);
  assert.match(messageClient({ ...d, arrivage: '2027-01-10' }, 'fr'), /Arrivage du : 10\/01\/2027/);
  assert.match(messageClient(d, 'wo'), /pare ngir togg/);
  assert.doesNotMatch(messageClient({ ...d, type: null, zone: null, date: null, avance: false }, 'fr'), /null|undefined|false/);
});
test('« vivant » ou « vivants », « 1 poulet » ou « 5 poulets » : l’accord suit le nombre, dans le message du client et la réponse de Babacar', () => {
  const d = { reference: 'VL-0042', type: null, zone: null, nom: 'Awa', telephone: '77 000 00 00', lieu: 'Yoff', region: 'DAKAR', date: null, avance: false, genre: 'Particulier', arrivage: null, occasion: null, poids: null, libre: false } as const;
  const produit = (quantite: number, pretACuire: boolean, type: string | null) => /Produit : (.*)/.exec(messageClient({ ...d, quantite, pretACuire, type }, 'fr'))![1];
  assert.deepEqual([produit(1, false, null), produit(5, false, null), produit(1, true, null), produit(5, true, null)], ['1 poulet, vivant', '5 poulets, vivants', '1 poulet, prêt à cuire', '5 poulets, prêts à cuire']);
  assert.deepEqual([produit(1, false, 'Coquelet'), produit(2, false, 'Coquelet')], ['1 × Coquelet, vivant', '2 × Coquelet, vivants']);
  for (const [n, attendu] of [[1, '1 × Coquelet, vivant :'], [5, '5 × Coquelet, vivants :']] as const) assert.ok(messagePrix('VL-0042', 'Coquelet', false, 'Yoff', simple(n)).includes(attendu));
  assert.ok(messagePrix('VL-0042', null, true, 'Yoff', simple(1)).includes('1 poulet, prêt à cuire :'));
});
test('une demande sans offre choisie dit ce qui manque : le type à conseiller, la date à voir ensemble', () => {
  const d = { reference: 'VL-0042', quantite: 200, type: null, pretACuire: false, zone: null, nom: 'Awa', telephone: '77 000 00 00', lieu: 'Yoff', region: 'DAKAR', date: null, avance: true, genre: 'Particulier', arrivage: null, occasion: null, poids: null, libre: true } as const;
  assert.match(messageClient(d, 'fr'), /200 poulets, vivants\nType : conseillez-moi\n[\s\S]*Date : à voir ensemble/);
  assert.match(messageClient(d, 'wo'), /200 ginaar, buy dund\nXeetu ginaar : digal ma\n[\s\S]*Kañ : dinanu ko waxtaan/);
  const complet = messageClient({ ...d, type: 'Poulet de chair', date: '2027-01-08' }, 'fr');
  assert.match(complet, /200 × Poulet de chair, vivants\n[\s\S]*Date : 08\/01\/2027/);
  assert.doesNotMatch(complet, /conseillez|ensemble/);
});
test('l’occasion s’ajoute au message seulement si le client en a choisi une', () => {
  const d = { reference: 'VL-0042', quantite: 10, type: null, poids: null, pretACuire: false, zone: null, nom: 'Awa', telephone: '77 000 00 00', lieu: 'Yoff', region: 'DAKAR', date: null, avance: false, genre: 'Particulier', arrivage: null, libre: false } as const;
  assert.match(messageClient({ ...d, occasion: nomOccasion('ANNIVERSAIRE', 'fr') }, 'fr'), /10 poulets, vivants\nOccasion : anniversaire\n/);
  assert.match(messageClient({ ...d, occasion: nomOccasion('MARIAGE', 'wo') }, 'wo'), /10 ginaar, buy dund\nNgir : céet\n/);
  assert.doesNotMatch(messageClient({ ...d, occasion: null, poids: null }, 'fr'), /Occasion/);
  // Les nombres de départ donnés par Fallou, et un texte pour chaque occasion dans les deux langues.
  assert.deepEqual(OCCASIONS.map(([, n]) => n), [2, 10, 50, 100, 50]);
  for (const l of [...TEXTES.occ, ...TEXTES.occ_mot]) assert.equal(l.length, OCCASIONS.length);
});
test('« sont-ils » et un numéro de téléphone ne se coupent jamais en fin de ligne, sur le site et dans l’espace', () => {
  const plats = (x: unknown): string[] => (typeof x === 'string' ? [x] : Array.isArray(x) ? x.flatMap(plats) : []);
  const coupable = /\p{L}-\p{L}|\d{2} \d{3} \d{2}|\S [?!:;»]|« /u;
  for (const s of Object.values(TEXTES).flatMap(plats)) assert.doesNotMatch(s, coupable);
  assert.doesNotMatch(NUMERO_REFUSE, coupable);
  for (const s of [numero('+221774836390'), enNumero('+221774836390')]) assert.match(s.replaceAll('\u00a0', '_'), /^(\+221_)?77_483_63_90$/);
  // Les écrans écrits à la main : aucun verbe suivi de « -ils », « -vous »… qui puisse se couper.
  for (const dossier of ['site/src/espace', 'site/src/public', 'serveur']) for (const f of readdirSync(dossier).filter((n) => /\.tsx?$/.test(n)))
    assert.doesNotMatch(readFileSync(`${dossier}/${f}`, 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''), /\p{L}-(ils?|elles?|on|ce|nous|t-)\b(?!\s*:)/u, f);
});
test('réponse de Babacar', () => {
  const m = messagePrix('VL-0042', 'Poulet de chair', true, 'Almadies', simple(50));
  assert.match(m, /Total : 175 000 F\n\nAvance à verser : 87 500 F\nReste à payer après la livraison : 87 500 F/);
  assert.match(messagePrix('VL-1', 'Poulet du pays', false, 'Pikine', simple(2)), /Vous payez après la livraison/);
  assert.equal(francs(1_210_000), '1 210 000 F');
  assert.equal(francs(-4500), '-4 500 F');
});
test('lien WhatsApp', () => assert.equal(lienWhatsApp('+221 77 483 63 90', 'Un + deux\nligne'), 'https://wa.me/221774836390?text=Un%20%2B%20deux%0Aligne'));
test('chaque texte existe en français et en wolof', () => {
  for (const [cle, v] of Object.entries(TEXTES)) { assert.equal(v.length, 2, cle); for (const x of v) assert.ok(x.length > 0, cle); }
});

test('un arrivage dont la date est là attend une confirmation, il ne devient pas disponible', () => {
  const midi = new Date('2027-01-10T12:00:00Z'), hier = '2027-01-09T23:59:00Z';
  const etat = (date: string | null, verifie = midi.toISOString()) => etatOffre(date, verifie, midi).etat;
  assert.deepEqual([etat('2027-01-11'), etat('2027-01-10'), etat('2027-01-02')], ['ARRIVAGE', 'ARRIVEE_A_CONFIRMER', 'ARRIVEE_A_CONFIRMER']);
  assert.deepEqual([etat(null), etat(null, hier)], ['DISPONIBLE', 'A_VERIFIER']);
  assert.equal(etatOffre(null, '2027-01-07T08:00:00Z', midi).joursSansVerifier, 3);
});
test('numéro d’un client : mobile, fixe ou étranger, et une seule forme par numéro', () => {
  const memes: Record<string, string[]> = {
    '+221774836390': ['77 483 63 90', '+221 77 483 63 90', '00221774836390', '221774836390', '77-483-63-90', '77.483.63.90', '\u202a+221\u00a077\u202f483 63 90\u202c', '77‑483‑63‑90'],
    '+221338234567': ['33 823 45 67', '+221 33 823 45 67', '00 221 33 823 45 67', '221338234567'],
    '+33612345678': ['+33 6 12 34 56 78', '0033612345678', '+33 (0)6 12 34 56 78', '+33 06 12 34 56 78'],
    '+2250712345678': ['+225 07 12 34 56 78', '002250712345678'],
    '+12125550123': ['+1 (212) 555-0123', '001 212 555 0123'],
  };
  for (const [attendu, ecrits] of Object.entries(memes)) for (const n of ecrits) assert.equal(normaliserNumeroClient(n), attendu, n);
  // Sans + ni 00, un numéro est sénégalais : un numéro étranger sans indicatif clair est refusé, pas deviné.
  for (const n of ['33612345678', '0612345678', '88 123 45 67', '+221 88 123 45 67', '+221 77 483 63', '+33', '+0612345678', '+1234567890123456', '77 483 63 9a', '+', '']) assert.equal(normaliserNumeroClient(n), null, n);
  assert.ok(estFixe('+221338234567') && !estFixe('+221774836390') && !estFixe('+33612345678'));
});
test('la connexion de Babacar garde sa règle : un mobile sénégalais seulement', () => {
  for (const n of ['33 823 45 67', '+221 33 823 45 67', '+33 6 12 34 56 78', '0033612345678']) assert.equal(normaliserNumero(n), null, n);
});
test('hors de Dakar : un montant ou « Offerte », jamais rien', () => {
  const c = { prixVente: 3500, region: 'AUTRE_REGION', livraisonClient: 0, livraisonOfferte: false } as const;
  assert.match(manquePourPrix(c)!, /Offerte/);
  assert.equal(manquePourPrix({ ...c, livraisonOfferte: true }), null);
  assert.equal(manquePourPrix({ ...c, livraisonClient: 40_000 }), null);
  assert.equal(manquePourPrix({ ...c, region: 'DAKAR' }), null);
  assert.match(manquePourPrix({ ...c, region: 'DAKAR', prixVente: null })!, /prix/);
});
test('retours en arrière : rouvrir avant l’avance, et Terminée redevient Livrée', () => {
  assert.ok(peutPasserA('AVANCE_ATTENDUE', 'NOUVELLE') && peutPasserA('TERMINEE', 'LIVREE'));
  assert.ok(!peutPasserA('CONFIRMEE', 'NOUVELLE') && !peutPasserA('CONFIRMEE', 'AVANCE_ATTENDUE') && !peutPasserA('LIVREE', 'CONFIRMEE') && !peutPasserA('TERMINEE', 'ANNULEE') && !peutPasserA('ANNULEE', 'NOUVELLE'));
});
test('paiement : une somme barrée ne compte plus, une avance se règle après une annulation', () => {
  const k = calculer(simple(50)), s = (montant: number, barree = false) => ({ montant, barree });
  assert.deepEqual(suivrePaiement(k, 'AVANCE_ATTENDUE', [s(50_000)], 0), { recu: 50_000, reste: 125_000, avanceManquante: 37_500, aRegler: 0 });
  assert.deepEqual(suivrePaiement(k, 'LIVREE', [s(87_500), s(87_500, true)], 0), { recu: 87_500, reste: 87_500, avanceManquante: 0, aRegler: 0 });
  assert.deepEqual(suivrePaiement(k, 'ANNULEE', [s(87_500)], 0), { recu: 87_500, reste: 0, avanceManquante: 0, aRegler: 87_500 });
  assert.equal(suivrePaiement(k, 'ANNULEE', [s(87_500)], 87_500).aRegler, 0);
});
test('réservée : gardée sur un arrivage, sans toucher au stock', () => {
  assert.ok(peutPasserA('NOUVELLE', 'RESERVEE') && peutPasserA('AVANCE_ATTENDUE', 'RESERVEE') && peutPasserA('RESERVEE', 'CONFIRMEE') && peutPasserA('RESERVEE', 'AVANCE_ATTENDUE') && peutPasserA('RESERVEE', 'ANNULEE') && peutPasserA('RESERVEE', 'NOUVELLE'));
  assert.ok(!peutPasserA('RESERVEE', 'LIVREE') && !peutPasserA('CONFIRMEE', 'RESERVEE') && !peutPasserA('ANNULEE', 'RESERVEE') && !stockRetire('RESERVEE'));
  assert.deepEqual([resteAReserver(400, 120), resteAReserver(400, 400), resteAReserver(100, 150)], [280, 0, 0]);
});
test('trop payé : ce qui dépasse le total est à régler, et ce qui est réglé ne compte plus', () => {
  const s = (montant: number, barree = false) => ({ montant, barree }), k = calculer(simple(20)); // 70 000 F, sous 50 poulets : pas d'avance
  assert.deepEqual(suivrePaiement(k, 'RESERVEE', [s(87_500)], 0), { recu: 87_500, reste: 0, avanceManquante: 0, aRegler: 17_500 });
  assert.deepEqual(suivrePaiement(k, 'CONFIRMEE', [s(87_500)], 17_500), { recu: 87_500, reste: 0, avanceManquante: 0, aRegler: 0 });
  assert.equal(suivrePaiement(k, 'ANNULEE', [s(87_500)], 17_500).aRegler, 70_000, 'annulée ensuite : le reste de l’argent est à régler aussi');
  assert.equal(suivrePaiement(k, 'LIVREE', [s(87_500, true)], 17_500).reste, 87_500, 'la somme est barrée après avoir rendu 17 500 F : le client les doit');
});
test('le bénéfice se partage entre éleveurs sans perdre un franc', () => {
  const p = (...q: number[]) => q.map((quantite, i) => ({ offreId: i + 1, quantite, prixEleveur: 1 }));
  assert.deepEqual(partagerMarge(20_000, p(50)), [20_000]);
  assert.deepEqual(partagerMarge(100, p(1, 1, 1)), [34, 33, 33]);
  assert.deepEqual(partagerMarge(-100, p(1, 1, 1)), [-34, -33, -33]);
  assert.deepEqual(partagerMarge(0, p(2, 1)), [0, 0]);
});
test('les périodes : la semaine part du lundi, et les bords de mois et d’année sont justes', () => {
  assert.deepEqual(PERIODES.map((p) => bornes(p, '2026-12-29')), [{ du: '2026-12-29', au: '2026-12-29' }, { du: '2026-12-28', au: '2027-01-03' }, { du: '2026-12-01', au: '2026-12-31' }, { du: '2026-01-01', au: '2026-12-31' }]);
  assert.deepEqual([bornes('semaine', '2026-12-27').du, bornes('semaine', '2026-12-28').du, bornes('mois', '2028-02-10').au], ['2026-12-21', '2026-12-28', '2028-02-29']);
  assert.deepEqual([decaler('jour', '2027-01-01', -1), decaler('semaine', '2026-12-29', 1), decaler('mois', '2026-03-31', -1), decaler('mois', '2026-12-05', 1), decaler('annee', '2026-07-01', -1)], ['2026-12-31', '2027-01-04', '2026-02-01', '2027-01-01', '2025-01-01']);
});
test('la comparaison se fait sur les mêmes jours', () => {
  const avant = (p: (typeof PERIODES)[number], jour: string, auj: string) => { const { du, au, memesJours } = periodeAvant(p, jour, auj); return [du, au, memesJours]; };
  assert.deepEqual(avant('mois', '2026-12-29', '2026-12-29'), ['2026-11-01', '2026-11-29', true]);
  assert.deepEqual(avant('mois', '2026-12-31', '2026-12-31'), ['2026-11-01', '2026-11-30', false], 'mois fini : tout le mois d’avant');
  assert.deepEqual(avant('mois', '2026-11-10', '2026-12-29'), ['2026-10-01', '2026-10-31', false]);
  assert.deepEqual(avant('mois', '2027-03-30', '2027-03-30'), ['2027-02-01', '2027-02-28', true], 'février est plus court');
  assert.deepEqual(avant('semaine', '2026-12-29', '2026-12-29'), ['2026-12-21', '2026-12-22', true]);
  assert.deepEqual(avant('jour', '2026-12-29', '2026-12-29'), ['2026-12-28', '2026-12-28', false]);
  assert.deepEqual(avant('annee', '2028-12-29', '2028-12-29'), ['2027-01-01', '2027-12-29', true], 'une année de 366 jours ne décale rien');
  assert.deepEqual(avant('annee', '2028-02-29', '2028-02-29'), ['2027-01-01', '2027-02-28', true]);
});
test('le total est le même par jour, par mois, par poulet, par éleveur, par client et par commande, au franc près', () => {
  let g = 7; const h = (n: number): number => (g = (g * 16807) % 2147483647) % n;
  for (const cas of ['ordinaire', 'pertes', 'énorme'] as const) {
    const l = Array.from({ length: 600 }, (_, i) => {
      const parts = Array.from({ length: 1 + h(4) }, (_, k) => ({ offreId: k + 1, quantite: 1 + h(cas === 'énorme' ? 90_000 : 70), prixEleveur: 1500 + h(3000), eleveurId: 1 + h(5), nomEleveur: `E${k}`, zone: 'Z', typeId: 1 + h(6), nomType: `T${k}` }));
      const quantite = parts.reduce((t, p) => t + p.quantite, 0), fraisTransport = h(cas === 'pertes' ? 400_000 : 9000);
      const k = calculer({ quantite, prixVente: cas === 'énorme' ? 90_000 : 3000 + h(2500), livraisonClient: h(5000), fraisTransport, seuilAvance: 50, parts });
      return { ...k, jour: plusJours('2026-01-01', h(365)), quantite, fraisTransport, genre: ['PARTICULIER', 'HOTEL', 'TRAITEUR'][i % 3]!, parts };
    });
    const t = bilan(l), somme = (x: { gagne: number }[]): number => x.reduce((s, y) => s + y.gagne, 0), combien = (x: { poulets: number }[]): number => x.reduce((s, y) => s + y.poulets, 0), an = bornes('annee', '2026-05-05');
    const vues = [barres('mois', an, l), barres('annee', an, l), classer('poulets', l), classer('eleveurs', l), classer('clients', l)];
    assert.deepEqual(vues.map(somme), vues.map(() => l.reduce((s, c) => s + c.marge, 0)), cas);
    assert.deepEqual(vues.map(combien), vues.map(() => t.poulets), cas);
    assert.deepEqual([vues[0]!.length, vues[1]!.length, t.gagne], [365, 12, t.ventes - t.eleveurs - t.transport], cas);
    assert.ok(Number.isSafeInteger(t.ventes) && (cas !== 'pertes' || t.gagne < 0), cas);
  }
  assert.deepEqual([bilan([]).gagne, classer('poulets', []), barres('semaine', bornes('semaine', '2026-12-29'), []).length], [0, [], 7]);
});
test('un nom venu du site ne devient jamais une formule dans Excel', () => {
  const ligne = { id: 1, reference: 'VL-0001', jour: '2026-12-29', nom: '=HYPERLINK("http://x";"Awa")', nomType: 'Poulet de chair', quantite: 2, vente: 7000, eleveurs: 6000, transport: 1500, gagne: -500 };
  assert.equal(pourExcel([ligne]), '\ufeffCommande;Date;Client;Poulet;Nombre;Vente;Éleveur;Transport;Bénéfice\r\nVL-0001;29/12/2026;"\'=HYPERLINK(""http://x"";""Awa"")";Poulet de chair;2;7000;6000;1500;-500');
});
test('un avis ne répète pas le genre quand le nom le dit déjà', () => {
  const dit = (nom: string | null, genre: 'RESTAURANT' | 'HOTEL' | 'PARTICULIER') => ditGenre({ nom, genre });
  assert.deepEqual([dit('Restaurant Chez Mame', 'RESTAURANT'), dit('Hotel du Lac', 'HOTEL'), dit('RESTORAA Awa', 'RESTAURANT')], [true, true, true]);
  assert.deepEqual([dit('Chez Mame', 'RESTAURANT'), dit(null, 'HOTEL'), dit('Awa', 'PARTICULIER'), dit('Restaurateur Diop', 'RESTAURANT')], [false, false, false, false]);
});

test('les fêtes : la date, l’arrêt du lendemain à l’heure de Dakar, et ce qui empêche d’activer', () => {
  const korite = { code: 'KORITE', jour: '2027-03-10', nomFr: null, active: true, rappelJours: 30, pasAvant: null } as const;
  // 23 h 59 à Dakar, le jour de la fête : elle est encore là. Une minute après, elle s'arrête.
  assert.deepEqual(['2027-03-10T23:59:59Z', '2027-03-11T00:00:00Z'].map((m) => enCours(korite, jourDakar(new Date(m)))), [true, false]);
  assert.equal(enCours({ active: true, jour: null }, '2030-01-01'), true, 'l’anniversaire reste jusqu’à ce que Babacar l’arrête');
  assert.deepEqual([jourDeFete('FIN_ANNEE', '2026-12-31', '2027-01-01'), jourDeFete('KORITE', '2027-03-10', '2028-01-01')], ['2027-12-31', '2027-03-10'], 'seule la fin d’année revient seule');
  const essai = (code: CodeFete, jour: string | null, nomFr: string | null = null) => empeche({ code, jour, nomFr }, '2027-03-11');
  assert.deepEqual([essai('KORITE', '2027-03-11'), essai('ANNIVERSAIRE', null), essai('AUTRE', null, 'Un mariage'), essai('FIN_ANNEE', null)], [null, null, null, null]);
  assert.match(essai('KORITE', '2027-03-10')!, /passée/); assert.match(essai('GAMOU', null)!, /date/); assert.match(essai('AUTRE', null)!, /nom/); assert.match(essai('AUTRE', '2027-03-10', 'Un mariage')!, /passée/);
});

test('les fêtes : le rappel vient au bon moment, et jamais pour rien', () => {
  const rappel = (jour: string, plus: Partial<Parameters<typeof rappelFete>[0]> = {}) => rappelFete({ code: 'KORITE', jour: '2027-03-10', nomFr: null, active: false, rappelJours: 30, pasAvant: null, ...plus }, jour);
  assert.deepEqual([rappel('2027-02-07'), rappel('2027-02-08'), rappel('2027-03-10'), rappel('2027-03-11')], [null, 'APPROCHE', 'APPROCHE', 'PASSEE']);
  assert.equal(rappel('2027-03-01', { active: true }), null, 'déjà sur le site');
  assert.equal(rappel('2027-03-11', { active: true }), 'PASSEE', 'arrêtée toute seule : il faut la prochaine date');
  assert.deepEqual([rappel('2027-03-01', { pasAvant: '2027-03-04' }), rappel('2027-03-04', { pasAvant: '2027-03-04' })], [null, 'APPROCHE'], 'plus tard');
  assert.deepEqual([rappel('2026-12-01', { code: 'FIN_ANNEE', jour: null }), rappel('2026-11-30', { code: 'FIN_ANNEE', jour: null })], ['APPROCHE', null]);
  assert.deepEqual([rappel('2027-03-01', { code: 'AUTRE', nomFr: 'Un mariage' }), rappel('2027-03-11', { code: 'AUTRE', nomFr: 'Un mariage' }), rappel('2027-03-01', { code: 'ANNIVERSAIRE', jour: null })], ['APPROCHE', null, null]);
});

test('les fêtes : les textes, dans les deux langues, et les phrases de l’espace', () => {
  for (const f of FETES) for (const l of ['fr', 'wo'] as const) {
    assert.ok(texteFete({ code: f.code, texteFr: null, texteWo: null }, l).length > 20);
    assert.equal(titreFete({ code: f.code, nomFr: null, nomWo: null }, l).length > 0, f.code !== 'AUTRE');
    assert.ok(f.texte[0].length <= 240 && f.texte[1].length <= 240);
  }
  assert.equal(`${nomFete({ code: 'KORITE', nomFr: null })} sera ${accordFete({ code: 'KORITE', nomFr: null }, 'arrêté')}.`, 'La Korité sera arrêtée.');
  assert.equal(`${nomFete({ code: 'GAMOU', nomFr: null })} sera ${accordFete({ code: 'GAMOU', nomFr: null }, 'arrêté')}.`, 'Le Gamou sera arrêté.');
});

test('les avis : le temps de lire, et des guillemets une seule fois', () => {
  assert.deepEqual([dureeAvis('Très bons poulets.'), dureeAvis('mot '.repeat(30))], [5000, 9900]);
  assert.deepEqual(['« Bon. »', '"Bon."', '“Bon.”', 'Bon.', 'Il a dit « bon ».', '« Bon », dit-il, « très bon »'].map(sansGuillemets), ['Bon.', 'Bon.', 'Bon.', 'Bon.', 'Il a dit « bon ».', '« Bon », dit-il, « très bon »']);
});

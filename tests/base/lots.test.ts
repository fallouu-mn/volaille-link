import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { jourDakar, plusJours } from '../../partage/metier.ts';
import type { AjoutLots, NouveauLot, OffreEspace } from '../../partage/modeles.ts';
import { ouvrirEspace } from './espace.ts';

const { base, app, eleveurs, appeler, demander, nouveauType, offre, commander, agir, changer, relire, mouvements, annuler, surLeSite, envoi, fermer } = await ouvrirEspace('lots');
after(fermer);
const lot = (typeId: number | null, plus: Partial<NouveauLot> = {}): NouveauLot => ({ typeId, poidsMin: 1500, poidsMax: 1800, stock: 40, prixEleveur: 3000, prixVente: 3500, disponibleLe: null, ageSemaines: null, sexe: null, note: null, photoUrl: null, photoIllustration: false, ...plus });
const ajout = (lots: NouveauLot[], plus: Partial<AjoutLots> = {}): AjoutLots => ({ cle: randomUUID(), eleveurId: eleveurs[0]!, lots, ...plus });
const nombre = async (): Promise<number[]> => (await base.query(`SELECT (SELECT count(*)::int FROM offre) o, (SELECT count(*)::int FROM mouvement_stock) m, (SELECT count(*)::int FROM eleveur) e, (SELECT count(*)::int FROM type_poulet) t`)).rows.map((r) => [r.o, r.m, r.e, r.t])[0]!;
const publiques = async (): Promise<Record<string, unknown>[]> => (await app.inject('/api/public/offres')).json();

test('un éleveur, plusieurs poids du même type à des prix différents : tout arrive ensemble, « Annuler » retire tout', async () => {
  const t = await nouveauType(), avant = await nombre();
  const { action, offres } = await demander('POST', '/lots', ajout([lot(t), lot(t, { poidsMin: 2000, poidsMax: 2300, prixEleveur: 3800, prixVente: 4500, stock: 25 }), lot(t, { poidsMin: 1200, poidsMax: 1200, disponibleLe: plusJours(jourDakar(), 9) })]), 201);
  assert.deepEqual(offres.map((o: OffreEspace) => [o.poids, o.stock, o.prixEleveur, o.prixVente, o.nomEleveur, o.disponibleLe !== null]), [['1,5 à 1,8 kg', 40, 3000, 3500, 'Modou', false], ['2 à 2,3 kg', 25, 3800, 4500, 'Modou', false], ['1,2 kg', 40, 3000, 3500, 'Modou', true]]);
  for (const o of offres) assert.deepEqual(await mouvements(o.id), [[o.stock, 'CREATION']]);
  assert.equal((await publiques()).filter((o) => o.typeId === t).length, 3);
  await annuler(action);
  assert.deepEqual(await nombre(), avant);
});

test('un seul lot refusé : rien n’est enregistré, ni l’éleveur, ni le nouveau poulet', async () => {
  const t = await nouveauType(), avant = await nombre(), neuf = { eleveurId: null, eleveur: { nom: 'Aliou', telephone: null, adresse: null, zone: 'Rufisque', notes: null } };
  for (const [faux, phrase, code] of [[{ prixVente: 3000 }, /^Lot 2 : votre prix doit être plus haut/, 400], [{ poidsMin: 1900 }, /^Lot 2 : le poids commence/, 400], [{ disponibleLe: jourDakar() }, /demain/, 400], [{ typeId: 999_999 }, /type de poulet/, 400], [{ photoUrl: 'https://ailleurs.example/x.jpg' }, /ne vient pas/, 400],
    [{ stock: 0 }, null, 400], [{ poidsMax: 50 }, null, 400], [{ poidsMin: 1500.5 }, null, 400], [{ ageSemaines: 0 }, null, 400], [{ sexe: 'AUTRE' }, null, 400], [{ intrus: 1 }, null, 400]] as const) {
    const r = await appeler('POST', '/lots', ajout([lot(t), { ...lot(t), ...faux } as NouveauLot], neuf));
    assert.equal(r.statusCode, code, JSON.stringify(faux)); if (phrase) assert.match(r.json().message, phrase);
  }
  for (const corps of [ajout([]), ajout([lot(t)], { eleveurId: null }), ajout([lot(null)]), ajout([lot(t)], { type: { nomFr: 'Pour rien' } as never }), ajout([lot(t)], { eleveurId: 999_999 }), { ...ajout([lot(t)]), cle: 'x' }]) await demander('POST', '/lots', corps, 400);
  assert.deepEqual(await nombre(), avant);
  assert.equal((await app.inject({ method: 'POST', url: '/api/espace/lots', payload: ajout([lot(t)]), headers: { origin: 'http://localhost:5173' } })).statusCode, 401, 'sans session');
});

test('l’éleveur et le poulet créés sur place partent avec « Annuler », sauf s’ils ont servi', async () => {
  const avant = await nombre(), corps = (nom: string) => ajout([lot(null), lot(null, { poidsMin: 2500, poidsMax: 3000 })], { eleveurId: null, eleveur: { nom, telephone: '77 123 45 67', adresse: null, zone: 'Rufisque', notes: null, actif: true }, type: { nomFr: `Brahma ${nom}`, nomWo: null, descriptionFr: null, descriptionWo: null, rare: true } });
  const a = await demander('POST', '/lots', corps('Aliou'), 201);
  assert.deepEqual([a.offres.length, new Set(a.offres.map((o: OffreEspace) => o.typeId)).size, a.offres[0].nomType, a.offres[0].zone], [2, 1, 'Brahma Aliou', 'Rufisque']);
  await annuler(a.action); assert.deepEqual(await nombre(), avant);
  const b = await demander('POST', '/lots', corps('Demba'), 201);
  await offre(b.offres[0].typeId, 5);
  assert.match((await annuler(b.action, 409)).message, /déjà servi/);
  assert.equal((await demander('GET', '/offres')).filter((o: OffreEspace) => o.nomEleveur === 'Demba').length, 2, 'rien n’est retiré à moitié');
});

test('le même envoi reçu deux fois n’ajoute rien de plus', async () => {
  const t = await nouveauType(), corps = ajout([lot(t), lot(t, { poidsMin: 2000, poidsMax: 2000 })]);
  const [a, b] = await Promise.all([demander('POST', '/lots', corps, 201), demander('POST', '/lots', corps, 201)]);
  assert.deepEqual(a.offres.map((o: OffreEspace) => o.id), b.offres.map((o: OffreEspace) => o.id));
  assert.deepEqual([a.action, b.action].filter((x) => x === null).length, 1);
  assert.equal((await demander('GET', '/offres')).filter((o: OffreEspace) => o.typeId === t).length, 2);
});

test('l’âge avance tout seul ; le client voit l’âge et coq ou poule, jamais la note', async () => {
  const t = await nouveauType(), { offres: [a, b, d] } = await demander('POST', '/lots', ajout([lot(t, { ageSemaines: 7, sexe: 'POULE', note: ' NOTE-SECRETE, prendre avant vendredi ' }), lot(t, { ageSemaines: 6, disponibleLe: plusJours(jourDakar(), 21) }), lot(t)]), 201);
  assert.deepEqual([a.ageSemaines, a.sexe, a.note, b.ageSemaines, d.ageSemaines, d.sexe], [7, 'POULE', 'NOTE-SECRETE, prendre avant vendredi', 6, null, null]);
  await base.query(`UPDATE offre SET ne_vers = ne_vers - 8 WHERE id = $1`, [a.id]);
  const vus = (await publiques()).filter((o) => o.typeId === t);
  assert.deepEqual(vus.map((o) => [o.id, o.ageSemaines, o.sexe]), [[a.id, 8, 'POULE'], [d.id, null, null], [b.id, 6, null]]);
  for (const url of ['/api/public/offres', `/api/public/offres/${a.id}`]) assert.doesNotMatch((await app.inject(url)).body, /SECRETE|vendredi|prix|eleveur|3000|3500/i);
  // Modifier, puis annuler.
  const { action, offre: m } = await demander('PATCH', `/offres/${a.id}`, { poidsMin: 1600, poidsMax: 1900, ageSemaines: 10, sexe: null, note: null });
  assert.deepEqual([m.poids, m.ageSemaines, m.sexe, m.note], ['1,6 à 1,9 kg', 10, null, null]);
  await annuler(action); const r = (await demander('GET', '/offres')).find((o: OffreEspace) => o.id === a.id);
  assert.deepEqual([r.poids, r.ageSemaines, r.sexe, r.note], ['1,5 à 1,8 kg', 8, 'POULE', 'NOTE-SECRETE, prendre avant vendredi']);
  for (const faux of [{ poidsMin: 1500 }, { poidsMax: 1500 }, { poidsMin: 1800, poidsMax: 1500 }]) await demander('PATCH', `/offres/${a.id}`, faux, 400);
  // Un ancien poids, écrit à la main, reste lisible tant que Babacar n'y touche pas.
  const vieux = await offre(t, 5, { poids: 'environ 2 kilos' }); await demander('PATCH', `/offres/${vieux}`, { prixVente: 3600 });
  assert.equal((await publiques()).find((o) => o.id === vieux)!.poids, 'environ 2 kilos');
});

test('poids pas connu : ajout, modification, « Annuler », puis commande et message sans poids', async () => {
  const t = await nouveauType(), { offres: [o] } = await demander('POST', '/lots', ajout([lot(t, { poidsMin: null, poidsMax: null })]), 201);
  assert.equal(o.poids, null); assert.equal((await publiques()).find((x) => x.id === o.id)!.poids, null, 'il est bien sur le site');
  for (const faux of [{ poidsMin: null }, { poidsMax: null }]) { await demander('POST', '/lots', ajout([lot(t, faux)]), 400); await demander('PATCH', `/offres/${o.id}`, { poidsMin: 1500, poidsMax: 1800, ...faux }, 400); }
  const r = await surLeSite('/commandes', envoi(o.id, 10)); assert.equal(r.statusCode, 201, r.body);
  assert.match(r.json().message, /Produit : 10 × /); assert.doesNotMatch(r.json().message, /Poids|null|undefined/);
  const c = (await demander('GET', '/commandes?statut=NOUVELLE')).commandes.find((x: { typeId: number }) => x.typeId === t);
  assert.deepEqual([c.poids, c.parts.map((p: { offreId: number; quantite: number; poids: null }) => [p.offreId, p.quantite, p.poids])], [null, [[o.id, 10, null]]]);
  const { offre: pese } = await demander('PATCH', `/offres/${o.id}`, { poidsMin: 1500, poidsMax: 1800 }); assert.equal(pese.poids, '1,5 à 1,8 kg'); assert.equal((await relire(c)).poids, null, 'la commande déjà reçue ne change pas');
  const { action, offre: oublie } = await demander('PATCH', `/offres/${o.id}`, { poidsMin: null, poidsMax: null }); assert.equal(oublie.poids, null);
  await annuler(action); assert.equal((await publiques()).find((x) => x.id === o.id)!.poids, '1,5 à 1,8 kg');
});

test('le poids choisi suit la commande : message, proposition, et « Répartir pour moi »', async () => {
  const t = await nouveauType(), { offres: [petit, gros] } = await demander('POST', '/lots', ajout([lot(t, { prixEleveur: 3500, prixVente: 4000 }), lot(t, { poidsMin: 2000, poidsMax: 2300, prixEleveur: 2000, prixVente: 2500 })]), 201);
  const autre = (await demander('POST', '/lots', ajout([lot(t, { stock: 20, prixEleveur: 3400, prixVente: 3900 })], { eleveurId: eleveurs[1]! }), 201)).offres[0];
  const r = await surLeSite('/commandes', envoi(petit.id, 50)); assert.equal(r.statusCode, 201, r.body);
  assert.match(r.json().message, /\nPoids : 1,5 à 1,8 kg\n/); assert.doesNotMatch(r.body, /Modou|Fatou|3500|4000/);
  let c = (await demander('GET', '/commandes?statut=NOUVELLE')).commandes[0];
  assert.deepEqual([c.poids, c.parts.map((p: { offreId: number; quantite: number; poids: string }) => [p.offreId, p.quantite, p.poids])], ['1,5 à 1,8 kg', [[petit.id, 30, '1,5 à 1,8 kg'], [autre.id, 20, '1,5 à 1,8 kg']]], 'même poids chez deux éleveurs, jamais le moins cher d’un autre poids');
  // Il en manque : un autre poids n'est pris que si Babacar le demande, et après les bons.
  c = await changer(c, { quantite: 70 }); assert.deepEqual([c.quantiteRepartie, c.repartitionComplete], [60, false]);
  c = (await agir(c, 'repartir')).commande; assert.deepEqual(c.parts.map((p: { offreId: number; quantite: number }) => [p.offreId, p.quantite]).sort((x: number[], y: number[]) => x[0]! - y[0]!), [[petit.id, 40], [gros.id, 10], [autre.id, 20]]);
  // Le lot change ensuite : la commande garde le poids choisi. Un autre type : le poids ne vaut plus.
  await demander('PATCH', `/offres/${petit.id}`, { poidsMin: 3000, poidsMax: 3200 }); assert.equal((await relire(c)).poids, '1,5 à 1,8 kg');
  c = await changer(c, { typeId: await nouveauType() }); assert.equal(c.poids, null);
  assert.equal((await commander(t, 5)).poids, null, 'par téléphone, aucun poids choisi');
});

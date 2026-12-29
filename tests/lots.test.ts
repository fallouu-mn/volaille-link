import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ages, lotPour, poidsRestants, regrouper } from '../partage/lots.ts';
import type { OffrePublique } from '../partage/modeles.ts';

const lot = (id: number, plus: Partial<OffrePublique> = {}): OffrePublique => ({ id, typeId: 1, nomFr: 'Poulet de chair', nomWo: 'Ginaar', zone: 'Keur Massar', poids: '1,5 à 1,8 kg', stock: 40, stockReference: 100, photoUrl: null, photoIllustration: false, ageSemaines: null, sexe: null, disponibleLe: null, stockVerifieLe: '2026-12-29T08:00:00Z', ...plus });

test('même poulet, même zone, même jour : une seule ligne ; sinon, des lignes séparées', () => {
  const g = regrouper([lot(1), lot(2, { poids: '2 à 2,3 kg', stock: 60 }), lot(3, { zone: 'Rufisque' }), lot(4, { typeId: 2 }), lot(5, { disponibleLe: '2027-01-10' }), lot(6, { disponibleLe: '2027-01-12' })]);
  assert.deepEqual(g.map((x) => [x.vitrine.id, x.vitrine.stock, x.choix.length]), [[2, 100, 2], [3, 40, 1], [4, 40, 1], [5, 40, 1], [6, 40, 1]]);
  assert.deepEqual(regrouper([]), []);
});

test('le même poids chez deux éleveurs se compte ensemble, même écrit autrement ; deux arrivages restent deux choix', () => {
  const [g] = regrouper([lot(1), lot(2, { poids: '1.5-1.8kg', stock: 25 }), lot(3, { poids: '1 kg', stock: 5 }), lot(4, { poids: 'gros' })]);
  assert.deepEqual(g!.choix.map((c) => [c.offres.map((o) => o.id), c.stock]), [[[3], 5], [[1, 2], 65], [[4], 40]], 'du plus léger au plus lourd, puis ceux qu’on ne sait pas lire');
  const arr = { disponibleLe: '2027-01-10' };
  assert.deepEqual(regrouper([lot(1, arr), lot(2, arr)])[0]!.choix.map((c) => c.stock), [40, 40], 'une réservation tient sur un seul arrivage');
});

test('ce qui est épuisé ne se compte pas et ne sert pas de vitrine ; un vrai lot avec photo passe devant', () => {
  const [g] = regrouper([lot(1, { stock: 0, photoUrl: '/vide.jpg' }), lot(2, { poids: '2 kg', stock: 60 }), lot(3, { poids: '3 kg', stock: 10, photoUrl: '/vraie.jpg' })]);
  assert.deepEqual([g!.vitrine.id, g!.vitrine.stock, g!.vitrine.stockReference, poidsRestants(g!), g!.choix.length], [3, 70, 200, ['2 kg', '3 kg'], 3]);
  const [vide] = regrouper([lot(1, { stock: 0 }), lot(2, { stock: 0, poids: '2 kg' })]);
  assert.deepEqual([vide!.vitrine.stock, poidsRestants(vide!)], [0, ['1,5 à 1,8 kg', '2 kg']]);
});

test('avec un nombre demandé : seulement les poids où il y en a assez, et le lot qui suffit reçoit la demande', () => {
  const offres = [lot(1), lot(2, { stock: 25 }), lot(3, { poids: '2 kg', stock: 60 })];
  assert.deepEqual(regrouper(offres, 65).map((g) => [g.vitrine.id, g.choix.length]), [[1, 1]]); assert.deepEqual(regrouper(offres, 66), []);
  const c = regrouper(offres)[0]!.choix[0]!;
  assert.deepEqual([1, 25, 26, 40, 65].map((q) => lotPour(c, q).id), [2, 2, 1, 1, 1]);
});

test('l’âge se dit seulement si chaque lot a le sien', () => {
  const de = (...a: (number | null)[]) => ages(regrouper(a.map((ageSemaines, i) => lot(i + 1, { ageSemaines })))[0]!.choix[0]!);
  assert.deepEqual([de(7), de(8, 6), de(7, null), de(null)], [[7, 7], [6, 8], null, null]);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ansDepuis } from '../partage/metier.ts';
import { borner, CADRES, depart, visible } from '../site/src/espace/cadrage.ts';

test('recadrer : le cadre garde sa forme et ne sort jamais de la photo', () => {
  for (const image of [0.4, 0.75, 1, 4 / 3, 3]) for (const cadre of Object.values(CADRES)) for (const zoom of [1, 1.7, 4]) {
    const { l, h } = visible(image, cadre, zoom);
    assert.ok(Math.abs((l * image) / h - cadre) < 1e-9, 'la photo n’est ni étirée ni écrasée');
    for (const x of [-5, 0, 0.5, 1, 5]) for (const y of [-5, 0.5, 5]) {
      const v = borner({ x, y, zoom }, image, cadre);
      assert.ok(v.x - l / 2 >= -1e-9 && v.x + l / 2 <= 1 + 1e-9 && v.y - h / 2 >= -1e-9 && v.y + h / 2 <= 1 + 1e-9, 'aucun bord vide');
    }
  }
  assert.deepEqual([borner({ x: 0.5, y: 0.5, zoom: 0 }, 1, 1).zoom, borner({ x: 0.5, y: 0.5, zoom: 99 }, 1, 1).zoom], [1, 4]);
});

test('le visage : une photo 4:5 est gardée entière, et une photo plus haute garde la tête', () => {
  const haut = (image: number) => { const v = depart('photoUrl', image), { l, h } = visible(image, CADRES.photoUrl, v.zoom); return [v.x - l / 2, v.y - h / 2, l, h].map((n) => Math.round(n * 1000) / 1000); };
  assert.deepEqual(haut(4 / 5), [0, 0, 1, 1]);
  assert.deepEqual(haut(2 / 3), [0, 0, 1, 0.833]);
  assert.deepEqual(depart('photoTravailUrl', 2 / 3), { x: 0.5, y: 0.5, zoom: 1 });
});

test('les années d’expérience se comptent seules, et changent au 1er janvier à Dakar', () => {
  assert.deepEqual([ansDepuis(2021, new Date('2026-12-31T23:59:59Z')), ansDepuis(2021, new Date('2027-01-01T00:00:00Z')), ansDepuis(2026, new Date('2026-06-01T12:00:00Z'))], [5, 6, 1]);
});

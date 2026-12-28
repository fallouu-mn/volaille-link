import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tant, typeAccorde } from '../partage/accords.ts';

test('le nombre et le type s’accordent, pour chaque type du site', () => {
  for (const [type, un, plusieurs] of [
    ['Poulet de chair', '1 poulet de chair', '600 poulets de chair'], ['Poulet du pays', '1 poulet du pays', '600 poulets du pays'],
    ['Poulet fermier', '1 poulet fermier', '600 poulets fermiers'], ['Coquelet', '1 coquelet', '600 coquelets'],
  ] as const) assert.deepEqual([tant(1, type), tant(600, type)], [un, plusieurs]);
  assert.equal(tant(1250, 'Poulet de chair'), '1\u202f250 poulets de chair');
  for (const [type, un, plusieurs] of [
    ['Ginaaru yàpp', '1 ginaaru yàpp', '600 ginaari yàpp'], ['Ginaaru réew mi', '1 ginaaru réew mi', '600 ginaari réew mi'],
    ['Ginaaru tool', '1 ginaaru tool', '600 ginaari tool'], ['Ginaar gu ndaw', '1 ginaar gu ndaw', '600 ginaar yu ndaw'],
  ] as const) assert.deepEqual([tant(1, type, 'wo'), tant(600, type, 'wo')], [un, plusieurs]);
});

test('un type ajouté par Babacar : bien accordé, ou laissé comme il l’a écrit', () => {
  for (const [type, plusieurs] of [
    ['Poule pondeuse', '20 poules pondeuses'], ['Pintade', '20 pintades'], ['Pintadeau', '20 pintadeaux'], ['Poulet bio', '20 poulets bio'], ['Poulet Brahma', '20 poulets Brahma'], ['Poulet blanc à rôtir', '20 poulets blancs à rôtir'],
    ['Poulet d’élevage local', '20 poulets d’élevage local'], ['Gros poulet', '20 poulets, Gros poulet'], ['Poulets fermiers', '20 poulets fermiers'], ['Brahma', '20 poulets, Brahma'], ['Coq', '20 coqs'], ['Oie', '20 oies'], ['Poulet local', '20 poulets locaux'],
  ] as const) assert.equal(tant(20, type), plusieurs);
  assert.deepEqual([tant(1, 'Brahma'), typeAccorde(20, 'Brahma'), typeAccorde(20, 'Poulet fermier')], ['1 poulet, Brahma', 'Brahma', 'Poulets fermiers']);
  // Sans nom en wolof, le site montre le nom français : il reste à part.
  assert.equal(tant(20, 'Poule pondeuse', 'wo'), '20 ginaar, Poule pondeuse');
});

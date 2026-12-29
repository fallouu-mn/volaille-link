import assert from 'node:assert/strict';
import { test } from 'node:test';
import { messageClient, repartir } from '../partage/metier.ts';
import { dansTranche, ditPoids, enGrammes, lirePoids, memePoids, TRANCHES } from '../partage/poids.ts';

test('un poids s’écrit toujours pareil, et les anciens écrits à la main se relisent', () => {
  assert.deepEqual(['1,5', '1.5', ' 2 ', '1,85 kg', '0,1', '20'].map(enGrammes), [1500, 1500, 2000, 1850, 100, 20_000]);
  assert.deepEqual(['', '0', '-1', '21', '1500', 'gros', '1,5 à 2', '1,2345'].map(enGrammes), Array(8).fill(null));
  assert.deepEqual([ditPoids(1500, 1800), ditPoids(2000, 2000), ditPoids(1250, 1500)], ['1,5 à 1,8 kg', '2 kg', '1,25 à 1,5 kg']);
  assert.deepEqual(['1,5 à 1,8 kg', '1.5-1.8kg', '1,8 – 1,5 kg', '2kg', 'environ 2 kg', '1500 g', '1,5'].map(lirePoids), [[1500, 1800], [1500, 1800], [1500, 1800], [2000, 2000], [2000, 2000], [1500, 1500], [1500, 1500]]);
  assert.deepEqual([null, '', 'gros', '3 poulets de 1 à 2 kg', '150 kg'].map(lirePoids), [null, null, null, null, null], 'on ne devine pas');
  for (const [a, b] of [[1500, 1800], [900, 900], [100, 20_000]] as const) assert.deepEqual(lirePoids(ditPoids(a, b)), [a, b]);
  assert.ok(memePoids('1,5 à 1,8 kg', '1.5-1.8kg') && memePoids('Gros', 'gros') && memePoids(null, null));
  assert.ok(!memePoids('1,5 kg', null) && !memePoids('1,5 kg', '1,5 à 1,8 kg') && !memePoids('gros', 'petit'));
});

test('le filtre du client : chaque lot tombe dans les bons poids, un poids illisible dans aucun', () => {
  const ou = (p: string | null) => TRANCHES.map((_, i) => i).filter((i) => dansTranche(p, i));
  assert.deepEqual([ou('1,2 à 1,4 kg'), ou('1,4 à 1,7 kg'), ou('1,5 kg'), ou('1,5 à 2 kg'), ou('2 kg'), ou('1 à 3 kg'), ou('gros'), ou(null)], [[0], [0, 1], [1], [1], [2], [0, 1, 2], [], []]);
});

test('« Répartir pour moi » : le même type et le même poids d’abord, puis les autres poids, puis les autres types', () => {
  const s = (offreId: number, typeId: number, poids: string | null, prixEleveur: number) => ({ offreId, typeId, poids, prixEleveur, disponible: 10 });
  const stocks = [s(1, 1, '2 à 2,3 kg', 2000), s(2, 1, '1,5 à 1,8 kg', 3000), s(3, 2, '1,5 à 1,8 kg', 1000), s(4, 1, '1.5-1.8kg', 2900)];
  const ordre = (n: number, poids: string | null) => repartir(n, 1, stocks, poids).map((p) => [p.offreId, p.quantite]);
  assert.deepEqual(ordre(35, '1,5 à 1,8 kg'), [[4, 10], [2, 10], [1, 10], [3, 5]]);
  assert.deepEqual(ordre(15, null), [[1, 10], [4, 5]], 'sans poids demandé, le moins cher comme avant');
});

test('le message du client dit le poids choisi, seulement s’il y en a un', () => {
  const d = { reference: 'VL-1', quantite: 5, type: 'Poulet de chair', poids: '1,5 à 1,8 kg', pretACuire: true, zone: 'Pikine', nom: 'Awa', telephone: '77', genre: 'Restaurant', arrivage: null, libre: false, occasion: null, lieu: 'Yoff', region: 'DAKAR' as const, date: null, avance: false };
  assert.match(messageClient(d, 'fr'), /\nPoids : 1,5 à 1,8 kg\n/); assert.match(messageClient(d, 'wo'), /\nDiisaay : 1,5 – 1,8 kg\n/);
  assert.doesNotMatch(messageClient({ ...d, poids: null }, 'fr'), /Poids|null/);
});

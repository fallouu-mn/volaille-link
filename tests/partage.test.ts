import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import type { OffreEspace } from '../partage/modeles.ts';
import { adresseQr, direAffiche, motsAffiche } from '../site/src/espace/affiche.ts';
import { codeQr } from '../site/src/espace/qr.ts';

const OFFRE: OffreEspace = { id: 1, typeId: 1, nomType: 'Poulet de chair', eleveurId: 7, nomEleveur: 'ELEVEUR-SECRET', zone: 'Keur Massar', eleveurActif: true, poids: '1,5 à 1,8 kg', stock: 1250, stockReference: 1300, prixEleveur: 3111, prixVente: 3777, photoUrl: null, photoIllustration: true, visible: true,
  disponibleLe: null, stockVerifieLe: '2026-12-28T10:00:00Z', exemple: false, demandes: 0, gardes: 0, reservations: 0, compteLe: null, prevus: null, arrives: null, attentes: 0, enVente: true };
const LE = new Date('2026-12-28T10:00:00Z');

test('l’image d’une offre ne dit ni prix, ni éleveur', () => {
  const m = motsAffiche(OFFRE, LE);
  assert.deepEqual(m, { nombre: '1\u202f250', mot: 'poulets', type: 'Poulet de chair', quand: 'Disponibles maintenant', lieu: 'Keur Massar, 1,5 à 1,8 kg', date: 'Stock du 28 décembre', illustration: false });
  for (const o of [OFFRE, { ...OFFRE, disponibleLe: '2027-03-01', photoUrl: 'x' }]) assert.doesNotMatch(JSON.stringify(motsAffiche(o, LE)) + direAffiche(motsAffiche(o, LE)), /SECRET|3111|3777|666|F CFA/);
});

test('un arrivage dit sa date et ce qui reste à réserver, et une photo d’illustration est annoncée', () => {
  const m = motsAffiche({ ...OFFRE, stock: 200, gardes: 199, disponibleLe: '2027-03-01', poids: null, photoUrl: 'x' }, LE);
  assert.deepEqual([m.nombre, m.mot, m.quand, m.lieu, m.illustration], ['1', 'poulet', 'Prêts le 1er mars, à réserver', 'Keur Massar', true]);
});

test('le code QR ouvre WhatsApp avec le numéro des réglages', () => {
  const adresse = adresseQr('+221774836390'), code = codeQr(adresse);
  assert.equal(adresse, 'https://wa.me/221774836390');
  // Ce dessin exact a été relu par un autre programme (jsQR), comme 98 autres textes de 1 à 106 caractères.
  assert.deepEqual([code.length, createHash('sha256').update(code.map((l) => l.map(Number).join('')).join('\n')).digest('hex')], [25, 'ff72607d6b81f37175585d64fa5edd2e6c0a93eaba3a92c5f64f40e47a1f9ba6']);
  assert.throws(() => codeQr('x'.repeat(107)));
});

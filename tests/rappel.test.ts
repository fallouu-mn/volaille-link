import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aVerifier } from '../partage/metier.ts';
import { adressesParProxys, lireEssai } from '../serveur/essai.ts';
import { aRattraper, avantRappel, messageAttente, messageDemande, messageRappel } from '../serveur/notifications.ts';

const a = (h: string): number => Date.parse(`2026-12-28T${h}Z`), H = 3_600_000;

test('le prochain rappel est aujourd’hui ou demain, à l’heure de Dakar', () => {
  assert.equal(avantRappel('07:30', a('07:00:00')), H / 2);
  assert.equal(avantRappel('07:30', a('07:30:00')), 24 * H, 'à l’heure pile, il est déjà parti');
  assert.equal(avantRappel('07:30', a('23:30:00')), 8 * H);
  assert.equal(avantRappel('00:00', a('23:59:00')), 60_000);
});

test('un serveur réveillé en retard rattrape le rappel pendant trois heures, pas avant l’heure, pas l’après-midi', () => {
  assert.deepEqual(['07:29:59', '07:30:00', '10:30:00', '10:30:01', '18:00:00'].map((h) => aRattraper('07:30', a(h))), [false, true, true, false, false]);
});

test('à vérifier : pas regardé aujourd’hui, ou un arrivage prévu et pas compté', () => {
  const o = { disponibleLe: null, stockVerifieLe: '2026-12-27T20:00:00Z', compteLe: null, stock: 5 }, le = new Date(a('07:30:00'));
  const oui = (plus: object) => aVerifier({ ...o, ...plus }, le);
  assert.deepEqual([oui({}), oui({ stock: 0 }), oui({ stockVerifieLe: '2026-12-28T06:00:00Z' }), oui({ disponibleLe: '2026-12-28' }), oui({ disponibleLe: '2026-12-28', compteLe: '2026-12-28T06:00:00Z' }), oui({ disponibleLe: '2026-12-29' })], [true, false, false, true, false, false]);
});

test('les mots des notifications', () => {
  assert.equal(messageDemande({ id: 12, quantite: 60, type: 'Poulet fermier', region: 'DAKAR' }).texte, '60 poulets fermiers, à livrer à Dakar.');
  assert.equal(messageDemande({ id: 12, quantite: 200, type: null, region: 'AUTRE_REGION' }).texte, '200 poulets, type à conseiller, à livrer hors de Dakar.');
  assert.equal(messageAttente({ offreId: 3, type: 'Poulet du pays', zone: 'Thiès' }).texte, 'Poulet du pays, Thiès : prévenez-le quand ils reviennent.');
  assert.deepEqual([messageRappel(1).texte, messageRappel(5).texte], ['Un stock à vérifier ce matin.', '5 stocks à vérifier ce matin.']);
});

test('la version d’essai : éteinte par défaut, et elle refuse de démarrer sans ses protections', () => {
  const bon = { ESSAI: 'oui', ESSAI_MOT_DE_PASSE: 'poulet-bleu-du-lundi', ESSAI_WHATSAPP: '77 000 99 99' };
  assert.deepEqual([lireEssai({}), lireEssai({ ESSAI: ' ' }), lireEssai(bon)], [null, null, { motDePasse: 'poulet-bleu-du-lundi', whatsapp: '+221770009999' }]);
  for (const [faux, phrase] of [[{ ESSAI: 'non' }, /« oui »/], [{ ESSAI_MOT_DE_PASSE: 'court' }, /12 caractères/], [{ ESSAI_MOT_DE_PASSE: undefined }, /12 caractères/], [{ ESSAI_WHATSAPP: '' }, /votre numéro/]] as const) assert.throws(() => lireEssai({ ...bon, ...faux }), phrase);
});

test('PROXYS se compte depuis la fin de la liste', () => {
  assert.deepEqual([adressesParProxys(undefined), adressesParProxys(' 41.82.0.9 ,172.70.1.1, '), adressesParProxys(Array(20).fill('1.1.1.1').join()).length], [[], ['172.70.1.1', '41.82.0.9'], 9]);
});

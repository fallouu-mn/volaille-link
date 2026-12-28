import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { jourDakar } from '../../partage/metier.ts';
import type { Accueil, FeteEspace } from '../../partage/modeles.ts';
import { ouvrirEspace } from './espace.ts';

let e: Awaited<ReturnType<typeof ouvrirEspace>>;
before(async () => { e = await ouvrirEspace('fete'); });
after(async () => { await e?.fermer(); });

const dans = (jours: number): string => jourDakar(new Date(Date.now() + jours * 86_400_000));
const FETE: FeteEspace = { titreFr: 'La Korité approche', titreWo: 'Kori gi jege na', texteFr: 'Dites à Babacar combien.', texteWo: 'Waxal Babacar ñaata.', debut: dans(0), fin: dans(9) };
const lire = async (): Promise<FeteEspace | null> => (await e.demander('GET', '/fete')).fete;
const poser = (c: object, attendu = 200) => e.demander('PUT', '/fete', { ...FETE, ...c }, attendu);
const surLeSite = async (): Promise<Accueil['fete']> => (await e.app.inject('/api/public/accueil')).json().fete;

test('sans fête, rien n’est montré', async () => { assert.deepEqual([await lire(), await surLeSite()], [null, null]); });

test('la fête se montre du premier au dernier jour, puis s’arrête toute seule', async () => {
  await poser({});
  assert.deepEqual(await lire(), FETE);
  assert.deepEqual(await surLeSite(), { titreFr: FETE.titreFr, titreWo: FETE.titreWo, texteFr: FETE.texteFr, texteWo: FETE.texteWo }, 'les dates ne partent pas sur le site');
  await poser({ debut: dans(1) });
  assert.equal(await surLeSite(), null, 'pas encore commencée');
  await poser({ debut: dans(-4), fin: dans(0) });
  assert.equal((await surLeSite())?.titreFr, FETE.titreFr, 'le dernier jour compte');
  await e.base.query('UPDATE reglage SET fete_fin = $1', [dans(-1)]); // une nuit passe
  assert.equal(await surLeSite(), null);
  assert.equal((await lire())?.fin, dans(-1), 'Babacar voit encore qu’elle est terminée');
});

test('arrêter, puis « Annuler » : tout revient, dates et textes ensemble', async () => {
  await poser({});
  const { action } = await e.demander('DELETE', '/fete');
  assert.deepEqual([await lire(), await surLeSite()], [null, null]);
  await e.annuler(action);
  assert.deepEqual(await lire(), FETE);
  const un = await poser({ titreFr: 'Le Gamou approche' });
  await poser({ fin: dans(3) });
  await e.annuler(un.action, 409);
  assert.deepEqual([(await lire())?.titreFr, (await lire())?.fin], [FETE.titreFr, dans(3)], 'un vieux « Annuler » ne mélange pas deux fêtes');
  assert.equal((await poser({ fin: dans(3) })).action, null, 'sans changement, rien à annuler');
});

test('le wolof manque : la fête existe en français seulement', async () => {
  await poser({ titreWo: '  ', texteWo: null, texteFr: '' });
  assert.deepEqual(await surLeSite(), { titreFr: FETE.titreFr, titreWo: null, texteFr: null, texteWo: null });
});

test('dates impossibles et mauvaises demandes : refusées, rien ne change', async () => {
  await poser({});
  for (const [c, phrase] of [[{ fin: dans(-1), debut: dans(-3) }, /déjà passé/], [{ debut: dans(5), fin: dans(2) }, /après le premier/], [{ fin: dans(400) }, /Trois mois/], [{ fin: '2027-02-30' }, /existe pas/]] as const) assert.match((await poser(c, 400)).message, phrase);
  for (const c of [{ titreFr: ' ' }, { titreFr: 'x'.repeat(81) }, { texteWo: 'x'.repeat(241) }, { debut: 'demain' }, { prix: 3000 }]) await poser(c, 400);
  assert.deepEqual(await lire(), FETE);
});

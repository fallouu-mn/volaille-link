import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { jourDakar, plusJours } from '../../partage/metier.ts';
import type { Accueil, Aujourdhui, FeteEspace } from '../../partage/modeles.ts';
import { ouvrirEspace } from './espace.ts';

let e: Awaited<ReturnType<typeof ouvrirEspace>>;
before(async () => { e = await ouvrirEspace('fete'); });
after(async () => { await e?.fermer(); });
beforeEach(async () => { await e.base.query(`UPDATE fete SET active = false, nom_fr = NULL, nom_wo = NULL, texte_fr = NULL, texte_wo = NULL, confirmee = false, rappel_jours = 30, pas_avant = NULL, jour = CASE code WHEN 'KORITE' THEN '2027-03-10'::date WHEN 'TABASKI' THEN '2027-05-17' WHEN 'MAGAL' THEN '2027-07-23' WHEN 'GAMOU' THEN '2027-08-14' END`); });

const dans = (jours: number): string => plusJours(jourDakar(), jours);
const lire = async (): Promise<FeteEspace[]> => e.demander('GET', '/fetes');
const une = async (code: string): Promise<FeteEspace> => (await lire()).find((f) => f.code === code)!;
const poser = (code: string, c: object, attendu = 200) => e.demander('PATCH', `/fetes/${code}`, c, attendu);
const activer = (code: string, remplace: string | null = null, attendu = 200) => e.demander('POST', `/fetes/${code}/activer`, { remplace }, attendu);
const surLeSite = async (): Promise<Accueil['fete']> => (await e.app.inject('/api/public/accueil')).json().fete;
const rappels = async (): Promise<Aujourdhui['fetes']> => ((await e.demander('GET', '/aujourdhui')) as Aujourdhui).fetes;

test('au départ : sept fêtes, les dates de 2027 à confirmer, et aucune sur le site', async () => {
  const l = await lire();
  assert.deepEqual(l.map((f) => [f.code, f.jour, f.confirmee, f.active, f.rappelJours]), [['FIN_ANNEE', `${jourDakar().slice(0, 4)}-12-31`, false, false, 30], ['KORITE', '2027-03-10', false, false, 30], ['TABASKI', '2027-05-17', false, false, 30],
    ['MAGAL', '2027-07-23', false, false, 30], ['GAMOU', '2027-08-14', false, false, 30], ['ANNIVERSAIRE', null, false, false, 30], ['AUTRE', null, false, false, 30]]);
  assert.equal(await surLeSite(), null);
});

test('une fête toute proche ne se montre jamais toute seule', async () => {
  await poser('KORITE', { jour: dans(1) });
  assert.equal(await surLeSite(), null);
  assert.deepEqual((await rappels()).find((f) => f.code === 'KORITE'), { code: 'KORITE', nomFr: null, jour: dans(1), quoi: 'APPROCHE' }, 'Babacar est prévenu');
  assert.equal(await surLeSite(), null, 'et rien ne change sans lui');
});

test('activer, arrêter, puis « Annuler »', async () => {
  await poser('KORITE', { jour: dans(9) });
  const { action } = await activer('KORITE');
  assert.deepEqual(await surLeSite(), { code: 'KORITE', nomFr: null, nomWo: null, texteFr: null, texteWo: null, jour: dans(9), confirmee: false });
  await e.annuler(action);
  assert.equal(await surLeSite(), null);
  await activer('KORITE');
  assert.equal((await activer('KORITE')).action, null, 'déjà active : rien ne change');
  const arret = await e.demander('POST', '/fetes/KORITE/arreter');
  assert.deepEqual([await surLeSite(), (await une('KORITE')).active], [null, false]);
  assert.ok(!(await rappels()).some((f) => f.code === 'KORITE'), 'il l’a arrêtée : on ne lui propose pas de la remettre');
  await e.annuler(arret.action);
  assert.equal((await surLeSite())?.code, 'KORITE');
});

test('une seule fête active : remplacer demande son accord, et « Annuler » remet la première', async () => {
  await poser('KORITE', { jour: dans(9) });
  await activer('KORITE');
  assert.match((await activer('ANNIVERSAIRE', null, 409)).message, /La Korité/);
  assert.match((await activer('ANNIVERSAIRE', 'GAMOU', 409)).message, /La Korité/, 'il croyait en arrêter une autre');
  assert.equal((await surLeSite())?.code, 'KORITE', 'rien n’a changé');
  const { action } = await activer('ANNIVERSAIRE', 'KORITE');
  assert.deepEqual([(await surLeSite())?.code, (await lire()).filter((f) => f.active).map((f) => f.code)], ['ANNIVERSAIRE', ['ANNIVERSAIRE']]);
  await e.annuler(action);
  assert.deepEqual([(await surLeSite())?.code, (await lire()).filter((f) => f.active).map((f) => f.code)], ['KORITE', ['KORITE']]);
  // Un vieux « Annuler » ne met pas deux fêtes ensemble.
  const arret = await e.demander('POST', '/fetes/KORITE/arreter');
  await activer('ANNIVERSAIRE');
  await e.annuler(arret.action, 409);
  assert.equal((await surLeSite())?.code, 'ANNIVERSAIRE');
  await assert.rejects(e.base.query(`UPDATE fete SET active = true WHERE code = 'GAMOU'`), /fete_une_seule/, 'la base le refuse aussi');
});

test('deux téléphones activent deux fêtes au même instant : une seule gagne', async () => {
  await poser('KORITE', { jour: dans(9) });
  const r = await Promise.all(['KORITE', 'ANNIVERSAIRE'].map((c) => e.appeler('POST', `/fetes/${c}/activer`, { remplace: null })));
  assert.deepEqual(r.map((x) => x.statusCode).sort(), [200, 409]);
  assert.equal((await lire()).filter((f) => f.active).length, 1);
});

test('le jour de la fête compte encore ; le lendemain à Dakar, elle s’arrête toute seule', async () => {
  await poser('KORITE', { jour: dans(0) });
  await activer('KORITE');
  assert.equal((await surLeSite())?.code, 'KORITE');
  await e.base.query(`UPDATE fete SET jour = $1 WHERE code = 'KORITE'`, [dans(-1)]); // une nuit passe
  assert.deepEqual([await surLeSite(), (await une('KORITE')).active], [null, false]);
  assert.deepEqual((await rappels()).find((f) => f.code === 'KORITE')?.quoi, 'PASSEE', 'on lui demande la date de l’année suivante, sans l’inventer');
  assert.match((await activer('KORITE', null, 409)).message, /passée/);
  // Il met la nouvelle date : elle n'est ni confirmée, ni remise sur le site toute seule.
  await poser('KORITE', { jour: dans(200) });
  assert.deepEqual([await surLeSite(), (await une('KORITE')).active, (await une('KORITE')).confirmee, (await rappels()).some((f) => f.code === 'KORITE')], [null, false, false, false]);
  // Une autre fête peut prendre sa place sans rien demander : l'ancienne était déjà finie.
  await e.base.query(`UPDATE fete SET jour = $1, active = true WHERE code = 'KORITE'`, [dans(-1)]);
  await activer('ANNIVERSAIRE');
  assert.equal((await surLeSite())?.code, 'ANNIVERSAIRE');
});

test('sans date, ou sans nom : pas d’activation ; l’anniversaire et « Autre fête » n’ont pas besoin de date', async () => {
  await e.base.query(`UPDATE fete SET jour = NULL WHERE code = 'TABASKI'`);
  assert.match((await activer('TABASKI', null, 409)).message, /date/);
  assert.match((await activer('AUTRE', null, 409)).message, /nom/);
  await poser('AUTRE', { nomFr: ' Un  mariage à préparer ', nomWo: '' });
  await activer('AUTRE');
  assert.deepEqual(await surLeSite(), { code: 'AUTRE', nomFr: 'Un mariage à préparer', nomWo: null, texteFr: null, texteWo: null, jour: null, confirmee: false });
  await poser('AUTRE', { nomFr: null }, 409);
  await activer('ANNIVERSAIRE', 'AUTRE');
  await poser('AUTRE', { jour: dans(3) });
  await activer('AUTRE', 'ANNIVERSAIRE');
  await poser('AUTRE', { jour: null });
  assert.deepEqual([(await surLeSite())?.code, (await surLeSite())?.jour], ['AUTRE', null]);
  await activer('FIN_ANNEE', 'AUTRE');
  assert.equal((await surLeSite())?.jour, `${jourDakar().slice(0, 4)}-12-31`);
});

test('« Plus tard » : on le lui redemande trois jours après', async () => {
  await poser('GAMOU', { jour: dans(20) });
  await e.demander('POST', '/fetes/GAMOU/plus-tard');
  assert.ok(!(await rappels()).some((f) => f.code === 'GAMOU'));
  await e.base.query(`UPDATE fete SET pas_avant = $1 WHERE code = 'GAMOU'`, [dans(0)]); // trois jours passent
  assert.ok((await rappels()).some((f) => f.code === 'GAMOU'));
  await poser('GAMOU', { rappelJours: 10 });
  assert.ok(!(await rappels()).some((f) => f.code === 'GAMOU'), 'prévenu 10 jours avant seulement');
});

test('date confirmée : une nouvelle date redevient « selon la lune »', async () => {
  await poser('KORITE', { jour: dans(9), confirmee: true });
  await activer('KORITE');
  assert.equal((await surLeSite())?.confirmee, true);
  await poser('KORITE', { jour: dans(10) });
  assert.equal((await surLeSite())?.confirmee, false);
  await poser('ANNIVERSAIRE', { confirmee: true }, 400);
});

test('mauvaises demandes : refusées, rien ne change', async () => {
  const avant = await lire();
  for (const [code, c, phrase] of [['KORITE', { jour: dans(-1) }, /déjà passée/], ['KORITE', { jour: dans(500) }, /Vérifiez l’année/], ['KORITE', { jour: '2027-02-30' }, /existe pas/], ['KORITE', { jour: null }, /date/], ['KORITE', { nomFr: 'Autre' }, /nom/], ['FIN_ANNEE', { jour: dans(3) }, /date/]] as const) assert.match((await poser(code, c, 400)).message, phrase);
  for (const c of [{ texteWo: 'x'.repeat(241) }, { rappelJours: 0 }, { rappelJours: 91 }, { jour: 'demain' }, { active: true }, { prix: 3000 }, {}]) await poser('KORITE', c, 400);
  await poser('NOEL', { jour: dans(3) }, 400);
  assert.deepEqual(await lire(), avant);
});

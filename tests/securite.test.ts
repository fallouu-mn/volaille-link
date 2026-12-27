import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import { cleAdresse, confiance, lireProxys } from '../serveur/adresse.ts';
import { demander } from '../serveur/mot-de-passe.ts';
import { creerFile, hacher, Occupe, refusMotDePasse, verifier } from '../serveur/secret.ts';

const hasard = (): string => `Test-${randomBytes(12).toString('hex')}`;

test('mot de passe haché : le bon passe, le mauvais et le compte absent non', async () => {
  const bon = hasard(), garde = await hacher(bon);
  assert.ok(!garde.includes(bon) && garde.length <= 255);
  assert.notEqual(garde, await hacher(bon), 'le sel change à chaque fois');
  assert.deepEqual([await verifier(bon, garde), await verifier(hasard(), garde), await verifier(bon, undefined)], [true, false, false]);
});

test('mot de passe trop court, trop long ou avec le numéro : refusé', () => {
  for (const mauvais of ['', 'onze-lettre', '           a ', 'x'.repeat(201), 'babacar774836390', 'Volaille 77 483 63 90 !', '+221-77-483-63-90']) assert.ok(refusMotDePasse(mauvais, '+221774836390'), mauvais);
  assert.equal(refusMotDePasse(hasard(), '+221774836390'), null);
});

test('jamais plus de 2 vérifications en même temps, et refus quand la file est pleine', async () => {
  const file = creerFile(2, 3);
  let enCours = 0, maximum = 0;
  const travail = () => file(async () => { maximum = Math.max(maximum, ++enCours); await new Promise((ok) => setTimeout(ok, 10)); enCours--; });
  const r = await Promise.allSettled(Array.from({ length: 10 }, travail));
  assert.equal(maximum, 2);
  assert.equal(r.filter((x) => x.status === 'fulfilled').length, 5);
  assert.ok(r.every((x) => x.status === 'fulfilled' || x.reason instanceof Occupe));
  await assert.rejects(file(() => Promise.reject(new Error('raté'))), /raté/);
  await Promise.all([travail(), travail(), travail()]); // une erreur libère bien sa place
  assert.equal(maximum, 2);
});

test('PROXYS est obligatoire en ligne et ignoré sur le PC', () => {
  assert.equal(lireProxys('3', false), 0);
  assert.equal(lireProxys('3', true), 3);
  for (const v of [undefined, '', '0', '-1', 'true', '10', '1.5']) assert.throws(() => lireProxys(v, true), /PROXYS/);
});

test('seuls nos intermédiaires sont crus, et le premier doit être sur une adresse privée', () => {
  const deux = confiance(2);
  assert.deepEqual([deux('10.0.0.5', 0), deux('::ffff:127.0.0.1', 0), deux('203.0.113.9', 0), deux('n’importe quoi', 0)], [true, true, false, false]);
  assert.deepEqual([deux('172.70.1.1', 1), deux('10.0.0.5', 2)], [true, false]);
});

test('une adresse IPv6 est bloquée avec tout son réseau', () => {
  assert.equal(cleAdresse('::ffff:41.82.1.2'), '41.82.1.2');
  assert.equal(cleAdresse('2001:db8:1:2:3:4:5:6'), '2001:db8:1:2::/64');
  assert.equal(cleAdresse('2001:0DB8:1:2::9'), '2001:db8:1:2::/64');
  assert.equal(cleAdresse('2001:db8::1'), '2001:db8:0:0::/64');
});

test('la commande ne montre jamais le mot de passe et le demande deux fois', async () => {
  const essai = async (a: string, b: string) => {
    const clavier = Object.assign(new PassThrough(), { isTTY: true, setRawMode() {} });
    let ecran = '';
    const reponse = demander(clavier, { write: (t) => { ecran += t; } }, () => {});
    clavier.write(`${a}\r`);
    setImmediate(() => clavier.write(`${b}\r`));
    return { resultat: await reponse.catch((e: Error) => e), ecran };
  };
  const mdp = hasard();
  const bon = await essai(mdp, mdp);
  assert.equal(bon.resultat, mdp);
  assert.equal(bon.ecran, 'Nouveau mot de passe (rien ne s’affiche) : \nEncore une fois : \n');
  assert.match(String((await essai(mdp, hasard())).resultat), /différents/);
});

import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { Reglages } from '../../partage/modeles.ts';
import { hacher } from '../../serveur/secret.ts';
import { ouvrirEspace } from './espace.ts';

let e: Awaited<ReturnType<typeof ouvrirEspace>>;
before(async () => { e = await ouvrirEspace('reglages'); });
after(async () => { await e?.fermer(); });
const lire = (): Promise<Reglages> => e.demander('GET', '/reglages');
const changer = (c: object, attendu = 200) => e.demander('PATCH', '/reglages', c, attendu);
const accueil = async () => (await e.app.inject('/api/public/accueil')).json();

test('un réglage changé se voit sur le site, et « Annuler » le remet', async () => {
  const depart = await lire();
  assert.deepEqual(depart, { adresseSite: null, cleNotifications: null, rappelA: '07:30', whatsapp: '+221774836390', heureDebut: 8, heureFin: 24, seuilAvance: 50, moyensPaiement: ['ESPECES', 'WAVE', 'ORANGE_MONEY', 'MIXX', 'CARTE', 'CHEQUE'] });
  for (const [c, attendu] of [[{ heureDebut: 9 }, 9], [{ heureFin: 22 }, 22], [{ seuilAvance: 80 }, 80], [{ whatsapp: '77 000 99 99' }, '+221770009999'], [{ moyensPaiement: ['WAVE', 'ESPECES'] }, ['ESPECES', 'WAVE']]] as const) {
    const cle = Object.keys(c)[0] as keyof Reglages, { action } = await changer(c);
    assert.deepEqual([(await lire())[cle], (await accueil())[cle]], [attendu, attendu], cle);
    await e.annuler(action);
    assert.deepEqual(await lire(), depart, `${cle} : pas remis`);
  }
  assert.equal((await changer({ seuilAvance: 50 })).action, null, 'rien n’a changé : rien à annuler');
});

test('la même heure au début et à la fin veut dire « à toute heure », et la base refuse toujours une fin avant le début', async () => {
  const { action } = await changer({ heureDebut: 9, heureFin: 9 });
  assert.deepEqual([(await accueil()).heureDebut, (await accueil()).heureFin], [9, 9]);
  await e.annuler(action);
  assert.deepEqual([(await lire()).heureDebut, (await lire()).heureFin], [8, 24]);
  await assert.rejects(e.base.query('UPDATE reglage SET heure_debut = 9, heure_fin = 8'), /reglage_heures/);
});

test('les réglages impossibles sont refusés avec une phrase simple', async () => {
  const depart = await lire();
  for (const [c, phrase] of [[{ heureDebut: 23, heureFin: 22 }, /avant l’heure de début/], [{ heureFin: 7 }, /avant l’heure de début/], [{ adresseSite: 'https://exemple.sn' }, /./], [{ whatsapp: '33 800 00 00' }, /mobile sénégalais/], [{ whatsapp: '+33 6 00 00 00 00' }, /mobile sénégalais/], [{ moyensPaiement: [] }, /au moins un/],
    [{}, /./], [{ heureFin: 25 }, /./], [{ seuilAvance: 0 }, /./], [{ seuilAvance: 2.5 }, /./], [{ seuilAvance: '60' }, /./], [{ moyensPaiement: ['BITCOIN'] }, /./], [{ vocalUrl: 'https://x' }, /./]] as const) assert.match((await changer(c, 400)).message, phrase, JSON.stringify(c));
  assert.deepEqual(await lire(), depart);
});

test('« Annuler » n’écrase pas un changement fait depuis, et garde des heures possibles', async () => {
  const { action } = await changer({ heureDebut: 5 });
  await changer({ heureFin: 7 });
  await e.annuler(action, 409);
  assert.deepEqual([(await lire()).heureDebut, (await lire()).heureFin], [5, 7]);
  await changer({ heureDebut: 8, heureFin: 24 });
});

test('le nouveau seuil et le nouveau numéro servent aux commandes suivantes, pas aux anciennes', async () => {
  const o = await e.offre(await e.nouveauType(), 500);
  const passer = async () => { const r = await e.surLeSite('/commandes', e.envoi(o, 60)); assert.equal(r.statusCode, 201, r.body); return r.json(); };
  const avant = await passer();
  assert.match(avant.message, /moitié/);
  await changer({ seuilAvance: 80, whatsapp: '770009999' });
  const apres = await passer();
  assert.doesNotMatch(apres.message, /moitié/);
  assert.match(apres.lienWhatsApp, /wa\.me\/221770009999/);
  const { rows } = await e.base.query('SELECT seuil_avance FROM commande WHERE reference = ANY($1) ORDER BY id', [[avant.reference, apres.reference]]);
  assert.deepEqual(rows.map((r) => r.seuil_avance), [50, 80]);
});

test('le mot de passe se change avec l’ancien : cet appareil reste connecté, les autres non', async () => {
  const mdp = () => `Essai-${randomBytes(9).toString('hex')}`, ancien = mdp(), nouveau = mdp();
  await e.base.query('UPDATE administrateur SET mot_de_passe = $1', [await hacher(ancien)]);
  await e.base.query('INSERT INTO session (empreinte, administrateur_id) VALUES ($1, 1)', [createHash('sha256').update('ailleurs').digest('hex')]);
  const envoyer = (payload: object, jeton = 'jeton') => e.app.inject({ method: 'POST', url: '/api/mot-de-passe', cookies: { vl_session: jeton }, headers: { origin: 'http://localhost:5173' }, payload });
  const ouvert = async (jeton: string) => (await e.app.inject({ url: '/api/moi', cookies: { vl_session: jeton } })).statusCode;
  assert.equal((await envoyer({ actuel: ancien, nouveau }, 'inconnu')).statusCode, 401, 'fermé sans session');
  for (const [corps, phrase] of [[{ actuel: 'faux', nouveau }, /actuel n’est pas le bon/], [{ actuel: ancien, nouveau: 'court' }, /12 caractères/], [{ actuel: ancien, nouveau: 'babacar 77 000 11 22' }, /numéro/]] as const) {
    const r = await envoyer(corps);
    assert.equal(r.statusCode, 400, 'jamais 401 : l’espace croirait la session finie'); assert.match(r.json().message, phrase);
  }
  assert.deepEqual([await ouvert('jeton'), await ouvert('ailleurs')], [200, 200], 'un refus ne ferme rien');
  const r = await envoyer({ actuel: ancien, nouveau });
  assert.deepEqual([r.statusCode, r.json()], [200, { fermees: 1 }]);
  assert.deepEqual([await ouvert('jeton'), await ouvert('ailleurs')], [200, 401]);
  const entrer = (motDePasse: string) => e.app.inject({ method: 'POST', url: '/api/connexion', headers: { origin: 'http://localhost:5173' }, payload: { telephone: '77 000 11 22', motDePasse } }).then((x) => x.statusCode);
  assert.deepEqual([await entrer(ancien), await entrer(nouveau)], [401, 200]);
  // Un téléphone laissé ouvert : cinq essais, pas plus.
  const essais = []; for (let i = 0; i < 6; i++) essais.push((await envoyer({ actuel: `faux ${i}`, nouveau: ancien })).statusCode);
  assert.deepEqual(essais, [400, 400, 400, 400, 400, 429]);
});

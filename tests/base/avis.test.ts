import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { Accueil, CommandeEspace, LesAvis, NouvelAvis } from '../../partage/modeles.ts';
import { ouvrirEspace } from './espace.ts';

const { base, app, demander, nouveauType, offre, commander, agir, changer, annuler, fermer } = await ouvrirEspace('avis');
after(fermer);
const type = await nouveauType();
await offre(type, 500);
const livrer = async (nom: string): Promise<CommandeEspace> => {
  let c = await changer(await commander(type, 4, { nom }), { prixVente: 3500 });
  for (const quoi of ['accepter', 'livrer']) c = (await agir(c, quoi)).commande;
  return c;
};
const lus = (): Promise<LesAvis> => demander('GET', '/avis');
const surLAccueil = async (): Promise<Accueil['avis']> => (await app.inject('/api/public/accueil')).json().avis;
const avis = (plus: Partial<NouvelAvis> = {}): NouvelAvis => ({ commandeId: null, genre: 'HOTEL', zone: 'Saly', nom: null, texte: 'Très bons poulets.', accord: true, accordNom: false, ...plus });

test('demander un avis : après la livraison seulement, une fois, avec « Annuler »', async () => {
  const pasLivree = await commander(type, 2);
  await demander('POST', `/commandes/${pasLivree.id}/demander-avis`, undefined, 409);
  const c = await livrer('Awa');
  const [a] = (await lus()).aDemander;
  assert.deepEqual([a!.commandeId, a!.demandeLe], [c.id, null]);
  assert.match(a!.message, /^Bonjour Awa, .*votre commande de 4 poulets.*Si vous êtes d’accord/);
  const { action } = await demander('POST', `/commandes/${c.id}/demander-avis`);
  assert.ok((await lus()).aDemander[0]!.demandeLe);
  assert.equal((await demander('POST', `/commandes/${c.id}/demander-avis`)).action, null);
  await annuler(action);
  assert.equal((await lus()).aDemander[0]!.demandeLe, null);
});

test('sans accord, rien n’est publié ; le nom demande son propre accord', async () => {
  const c = await livrer('NOM-DU-CLIENT');
  await demander('POST', '/avis', avis({ accord: false, accordNom: true, nom: 'Awa' }), 400);
  await demander('POST', '/avis', avis({ accordNom: true, nom: '  ' }), 400);
  await demander('POST', '/avis', avis({ commandeId: c.id, genre: 'RESTAURANT', zone: 'Dakar', nom: 'NOM-DU-CLIENT', texte: 'Sans mon nom.' }), 201);
  assert.deepEqual((await surLAccueil()).map(({ id: _, ...x }) => x), [{ texte: 'Sans mon nom.', genre: 'RESTAURANT', zone: 'Dakar', nom: null }]);
  assert.doesNotMatch((await app.inject('/api/public/accueil')).body, /NOM-DU-CLIENT/);
  const { avis: [a], aDemander } = await lus();
  assert.deepEqual([a!.nomClient, a!.accordNom, aDemander.some((x) => x.commandeId === c.id)], ['NOM-DU-CLIENT', false, false]);
  await demander('POST', '/avis', avis({ commandeId: c.id }), 409);
  // L'accord pour le nom arrive plus tard, puis il est repris.
  const { action } = await demander('PATCH', `/avis/${a!.id}`, { accordNom: true });
  assert.equal((await surLAccueil())[0]!.nom, 'NOM-DU-CLIENT');
  await annuler(action);
  assert.equal((await surLAccueil())[0]!.nom, null);
  assert.equal((await base.query(`SELECT 1 FROM action_annulable WHERE (avant::text || apres::text) LIKE '%NOM-DU-CLIENT%' AND genre LIKE '%AVIS%'`)).rowCount, 0, 'aucun nom dans « Annuler »');
  // La base refuse aussi.
  await assert.rejects(base.query('UPDATE avis SET accord = false, accord_le = NULL WHERE id = $1', [a!.id]), /avec_accord/);
  await assert.rejects(base.query('UPDATE avis SET accord_le = NULL WHERE id = $1', [a!.id]), /date_accord/);
  await assert.rejects(base.query('UPDATE avis SET accord_nom = true, accord_nom_le = now(), nom = NULL WHERE id = $1', [a!.id]), /nom_avec_accord/);
  await demander('POST', `/avis/${a!.id}/supprimer`);
});

test('sans accord, l’avis est gardé et reste privé ; la date de chaque accord est notée, et retirer l’accord cache l’avis', async () => {
  await demander('POST', '/avis', avis({ accord: false, nom: 'Awa', texte: 'Gardé pour moi.' }), 201);
  assert.deepEqual(await surLAccueil(), []);
  const lire = async () => (await lus()).avis.find((x) => x.texte === 'Gardé pour moi.')!;
  let a = await lire();
  const { id } = a;
  assert.deepEqual([a.accord, a.accordLe, a.accordNom, a.accordNomLe, a.publie], [false, null, false, null, false]);
  for (const c of [{ publie: true }, { accordNom: true }, { accord: false, publie: true }]) await demander('PATCH', `/avis/${id}`, c, 409);
  // L'accord arrive plus tard. Il est daté, mais ne publie rien tout seul.
  const { action } = await demander('PATCH', `/avis/${id}`, { accord: true });
  a = await lire();
  assert.ok(Math.abs(Date.parse(a.accordLe!) - Date.now()) < 60_000);
  assert.deepEqual([a.accord, a.accordNomLe, a.publie, await surLAccueil()], [true, null, false, []]);
  await annuler(action);
  assert.deepEqual([(await lire()).accord, (await lire()).accordLe], [false, null]);
  await demander('PATCH', `/avis/${id}`, { accord: true, publie: true });
  const premier = (await lire()).accordLe;
  await demander('PATCH', `/avis/${id}`, { accordNom: true });
  a = await lire();
  assert.ok(a.accordNomLe);
  assert.equal(a.accordLe, premier, 'la première date ne bouge pas');
  assert.deepEqual((await surLAccueil()).map((x) => [x.texte, x.nom]), [['Gardé pour moi.', 'Awa']]);
  assert.doesNotMatch((await app.inject('/api/public/accueil')).body, /accord/i);
  // Il change d'avis : tout est caché d'un coup, et « Annuler » remet tout avec les mêmes dates.
  const retrait = await demander('PATCH', `/avis/${id}`, { accord: false });
  const b = await lire();
  assert.deepEqual([b.accord, b.accordLe, b.accordNom, b.accordNomLe, b.publie, await surLAccueil()], [false, null, false, null, false, []]);
  await annuler(retrait.action);
  assert.deepEqual(await lire(), a);
  await demander('POST', `/avis/${id}/supprimer`);
});

test('un ancien client sans commande : genre et zone demandés, retiré à tout moment, trois avis au plus', async () => {
  assert.deepEqual(await surLAccueil(), []);
  await demander('POST', '/avis', { ...avis(), zone: ' ' }, 400);
  const { action } = await demander('POST', '/avis', avis({ texte: 'Erreur' }), 201);
  await annuler(action);
  for (const n of [1, 2, 3, 4]) await demander('POST', '/avis', avis({ texte: `Avis ${n}`, ...(n === 4 && { nom: 'Hôtel du Lac', accordNom: true }) }), 201);
  const vus = await surLAccueil();
  assert.deepEqual(vus.map((x) => x.texte), ['Avis 4', 'Avis 3', 'Avis 2'], 'les trois derniers');
  assert.deepEqual([vus[0]!.nom, vus[0]!.zone, vus[0]!.genre], ['Hôtel du Lac', 'Saly', 'HOTEL']);
  const retire = await demander('PATCH', `/avis/${vus[0]!.id}`, { publie: false });
  assert.deepEqual((await surLAccueil()).map((x) => x.texte), ['Avis 3', 'Avis 2', 'Avis 1']);
  await annuler(retire.action);
  assert.equal((await surLAccueil())[0]!.texte, 'Avis 4');
  // Un nouveau texte ne passe pas sans dire si le client est d'accord.
  await demander('PATCH', `/avis/${vus[0]!.id}`, { texte: 'Autre chose' }, 400);
  await demander('POST', `/avis/${vus[0]!.id}/supprimer`);
  await demander('POST', `/avis/${vus[0]!.id}/supprimer`, undefined, 404);
  for (const [m, url] of [['GET', '/avis'], ['POST', '/avis'], ['PATCH', '/avis/1'], ['POST', '/avis/1/supprimer']] as const) assert.equal((await app.inject({ method: m, url: `/api/espace${url}`, headers: { origin: 'http://localhost:5173' } })).statusCode, 401, url);
});

test('modifier un avis : les premiers mots restent, un texte refusé quitte le site, « Annuler » remet tout', async () => {
  await demander('POST', '/avis', avis({ texte: 'Tres bon poulets.', nom: 'Awa', accordNom: true }), 201);
  const lire = async () => (await lus()).avis[0]!, depart = await lire(), id = depart.id;
  await base.query(`UPDATE avis SET accord_le = accord_le - interval '3 days' WHERE id = $1`, [id]);
  const vieux = (await lire()).accordLe!;
  assert.match((await demander('PATCH', `/avis/${id}`, { texte: 'Très bons poulets.' }, 400)).message, /d’accord avec ce texte/);
  // Oui : il reste sur le site, avec un accord daté d'aujourd'hui.
  const oui = await demander('PATCH', `/avis/${id}`, { texte: 'Très bons poulets.', accordTexte: true, genre: 'PARTICULIER', zone: 'Mermoz' });
  let a = await lire();
  assert.deepEqual([a.texte, a.textePremier, a.publie, a.genre, a.zone, a.nom, a.accordNom], ['Très bons poulets.', 'Tres bon poulets.', true, 'PARTICULIER', 'Mermoz', 'Awa', true]);
  assert.ok(a.modifieLe && a.accordLe! > vieux);
  assert.equal((await surLAccueil())[0]!.texte, 'Très bons poulets.');
  assert.doesNotMatch((await app.inject('/api/public/accueil')).body, /Tres bon|premier|modifie/i, 'la première version ne sort jamais');
  await annuler(oui.action);
  a = await lire();
  assert.deepEqual([a.texte, a.textePremier, a.modifieLe, a.genre, a.zone, a.accordLe], ['Tres bon poulets.', null, null, 'HOTEL', 'Saly', vieux]);
  // Pas encore : gardé pour Babacar, même s'il demande de le publier.
  await demander('PATCH', `/avis/${id}`, { texte: 'Très bons poulets', accordTexte: false, publie: true, accord: true });
  a = await lire();
  assert.deepEqual([a.accord, a.accordLe, a.accordNom, a.publie, a.textePremier, (await surLAccueil()).some((x) => x.id === id)], [false, null, false, false, 'Tres bon poulets.', false]);
  // Une deuxième correction garde la toute première version. Le nom seul se change sans redemander le texte.
  await demander('PATCH', `/avis/${id}`, { texte: 'Très bons poulets !', accordTexte: true, accord: true, publie: true, nom: 'NOM-CORRIGE' });
  a = await lire();
  assert.deepEqual([a.textePremier, a.nom, a.publie, (await surLAccueil())[0]!.nom], ['Tres bon poulets.', 'NOM-CORRIGE', true, null]);
  await demander('PATCH', `/avis/${id}`, { texte: ' ', accordTexte: true }, 400);
  // Supprimé : ses mots et son nom quittent aussi « Annuler ».
  await demander('POST', `/avis/${id}/supprimer`);
  assert.equal((await base.query(`SELECT 1 FROM action_annulable WHERE (avant::text || apres::text) ~ 'NOM-CORRIGE|bons? poulets'`)).rowCount, 0);
});

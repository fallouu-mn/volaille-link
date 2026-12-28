import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { ClientAPrevenir, OffreEspace } from '../../partage/modeles.ts';
import { ouvrirEspace } from './espace.ts';

const { base, app, demander, nouveauType, offre, surLeSite, envoi, numero, annuler, fermer } = await ouvrirEspace('prevenir');
after(fermer);
const demande = async (id: number, nom: string, langue: 'fr' | 'wo' = 'fr', telephone = numero()) => { const r = await surLeSite(`/offres/${id}/attentes`, { nom, telephone, langue, site: '' }, `41.82.1.${Math.floor(Math.random() * 250)}`); assert.equal(r.statusCode, 201, r.body); return telephone; };
const vue = async (id: number): Promise<OffreEspace> => (await demander('GET', '/offres')).find((o: OffreEspace) => o.id === id);
const liste = (id: number): Promise<ClientAPrevenir[]> => demander('GET', `/offres/${id}/attentes`);
const vide = async () => { const id = await offre(await nouveauType(), 5); await demander('POST', `/offres/${id}/stock`, { stock: 0 }); return id; };

test('les poulets reviennent : Babacar voit qui attend, dans l’ordre, avec un message prêt dans la bonne langue', async () => {
  const id = await vide();
  await demande(id, 'Awa'); await demande(id, 'Moussa', 'wo');
  const avant = await vue(id);
  assert.deepEqual([avant.attentes, avant.enVente], [2, false]);
  await demander('POST', `/offres/${id}/stock`, { stock: 30 });
  const apres = await vue(id), clients = await liste(id);
  assert.deepEqual([apres.attentes, apres.enVente], [2, true]);
  assert.deepEqual(clients.map((c) => [c.nom, c.langue, c.prevenuLe]), [['Awa', 'fr', null], ['Moussa', 'wo', null]]);
  assert.match(clients[0]!.message, /^Bonjour Awa, .*sont de retour : Type \d+, Keur Massar\. Combien en voulez-vous \?$/);
  assert.match(clients[1]!.message, /^Salaamaalekum Moussa, .*dellusi nañu/);
  for (const c of clients) assert.doesNotMatch(c.message, /Modou|3 ?[05]00|F\b/, 'ni éleveur, ni prix');
});

test('prévenu une seule fois, puis « Annuler » le remet dans la liste', async () => {
  const id = await vide(), telephone = await demande(id, 'Awa');
  const [c] = await liste(id);
  await demander('POST', `/attentes/${c!.id}/prevenir`, undefined, 409);
  await demander('POST', `/offres/${id}/stock`, { stock: 9 });
  // Deux appuis en même temps ne comptent qu'une fois.
  const faits = await Promise.all([1, 2].map(() => demander('POST', `/attentes/${c!.id}/prevenir`))), action = faits.find((f) => f.action !== null)!.action;
  assert.equal(faits.filter((f) => f.action !== null).length, 1);
  assert.equal((await vue(id)).attentes, 0);
  assert.ok((await liste(id))[0]!.prevenuLe, 'il reste visible un jour, pour rouvrir le message');
  await annuler(action);
  assert.equal((await vue(id)).attentes, 1);
  // Il redemande après avoir été prévenu : « Annuler » ne crée pas un doublon.
  const { action: encore } = await demander('POST', `/attentes/${c!.id}/prevenir`);
  await demander('POST', `/offres/${id}/stock`, { stock: 0 });
  await demande(id, 'Awa', 'fr', telephone);
  await annuler(encore, 409);
  assert.equal((await vue(id)).attentes, 1);
  await base.query(`UPDATE attente_retour SET prevenu_le = now() - interval '2 days' WHERE id = $1`, [c!.id]);
  assert.equal((await liste(id)).length, 1, 'l’ancien n’est plus montré');
});

test('un arrivage complet qui se libère : le message dit la date, et le site ne montre jamais qui attend', async () => {
  const id = await offre(await nouveauType(), 3, { disponibleLe: '2099-01-10' });
  const { reference } = (await surLeSite('/commandes', envoi(id, 3))).json();
  const c = (await demander('GET', '/commandes')).commandes.find((x: { reference: string }) => x.reference === reference);
  const { commande } = await demander('POST', `/commandes/${c.id}/accepter`, { version: c.version });
  await demande(id, 'ATTEND-SECRET');
  assert.equal((await vue(id)).enVente, false);
  await demander('POST', `/commandes/${c.id}/annuler`, { version: commande.version });
  assert.equal((await vue(id)).enVente, true);
  assert.match((await liste(id))[0]!.message, /de nouveau réserver .* prêts le 10\/01\/2099/);
  for (const url of ['/api/public/offres', `/api/public/offres/${id}`, '/api/public/accueil']) assert.doesNotMatch((await app.inject(url)).body, /ATTEND-SECRET|attentes|enVente/);
  assert.equal((await app.inject(`/api/espace/offres/${id}/attentes`)).statusCode, 401);
});

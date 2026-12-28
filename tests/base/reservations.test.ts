import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { jourDakar } from '../../partage/metier.ts';
import type { CommandeEspace, OffreEspace, OffrePublique } from '../../partage/modeles.ts';
import { effacerClient } from '../../serveur/effacement.ts';
import { ouvrirEspace } from './espace.ts';

const { base, app, appeler, demander, nouveauType, offre, agir, changer, relire, stock, mouvements, annuler, payer, surLeSite, envoi, numero, fermer } = await ouvrirEspace('reservations');
after(fermer);
const dans = (j: number): string => jourDakar(new Date(Date.now() + j * 86_400_000));
const arrivage = async (nombre: number, plus: object = {}): Promise<number> => offre(await nouveauType(), nombre, { disponibleLe: dans(10), ...plus });
/** Une demande faite sur le site, comme un vrai client. Une adresse par essai, pour ne pas toucher à la limite d'envois. */
let ip = 0;
const demande = async (offreId: number, quantite: number, plus: object = {}): Promise<CommandeEspace> => {
  const r = await surLeSite('/commandes', envoi(offreId, quantite, plus), `41.82.7.${++ip}`);
  assert.equal(r.statusCode, 201, r.body);
  return (await demander('GET', '/commandes')).commandes.find((c: CommandeEspace) => c.reference === r.json().reference);
};
const accepter = async (offreId: number, quantite: number, plus: object = {}): Promise<CommandeEspace> => (await agir(await demande(offreId, quantite, plus), 'accepter')).commande;
const reservee = async (offreId: number, quantite: number): Promise<CommandeEspace> => { const c = await accepter(offreId, quantite); return c.avance ? (await payer(c, c.avance)).commande : c; };
const lire = async (id: number): Promise<OffreEspace> => (await demander('GET', '/offres')).find((o: OffreEspace) => o.id === id);
const publique = async (id: number): Promise<OffrePublique> => (await app.inject(`/api/public/offres/${id}`)).json();

test('accepter une réservation : prix, avance datée, « Réservée », et le stock ne bouge pas', async () => {
  const o = await arrivage(400);
  let c = await changer(await demande(o, 120), { prixVente: 4000 });
  c = (await agir(c, 'accepter')).commande;
  assert.deepEqual([c.statut, c.avance, c.reserveeSurId, c.parts.map((p) => [p.offreId, p.quantite])], ['AVANCE_ATTENDUE', 240_000, o, [[o, 120]]]);
  const encaisser = (corps: object, attendu = 200) => agir(c, 'encaisser', { montant: 100_000, moyen: 'ORANGE_MONEY', ...corps }, attendu);
  await encaisser({ jour: dans(1) }, 400);
  await encaisser({ jour: '2026-02-30' }, 400);
  c = (await encaisser({ jour: dans(-3) })).commande;
  assert.deepEqual([c.statut, c.avanceManquante, c.sommes.map((s) => [s.montant, s.moyen, jourDakar(new Date(s.recuLe))])], ['AVANCE_ATTENDUE', 140_000, [[100_000, 'ORANGE_MONEY', dans(-3)]]]);
  c = (await encaisser({ montant: 140_000 })).commande;
  assert.deepEqual([c.statut, jourDakar(new Date(c.sommes[1]!.recuLe)), c.confirmeeLe], ['RESERVEE', dans(0), null], 'sans date : aujourd’hui');
  assert.deepEqual([await stock(o), await mouvements(o)], [400, [[400, 'CREATION']]]);
  const l = await lire(o);
  assert.deepEqual([l.gardes, l.reservations, l.demandes], [120, 1, 0]);
  await agir(c, 'livrer', {}, 409);
  await agir(c, 'servir', {}, 409);
  await agir(c, 'repartir', {}, 409);
  await changer(c, { parts: [] }, 409);
});

test('moins de 50 poulets : réservée tout de suite, et « Annuler » libère les poulets', async () => {
  const o = await arrivage(60), d = await demande(o, 49);
  const { action, commande } = await agir(d, 'accepter');
  assert.deepEqual([commande.statut, (await lire(o)).gardes], ['RESERVEE', 49]);
  await annuler(action);
  const c = await relire(d);
  assert.deepEqual([c.statut, c.parts, c.reserveeSurId, (await lire(o)).gardes], ['NOUVELLE', [], null, 0]);
});

test('deux réservations acceptées en même temps ne dépassent jamais la quantité annoncée', async () => {
  const o = await arrivage(400), l = await Promise.all([demande(o, 250), demande(o, 250), demande(o, 250)]);
  const r = await Promise.all(l.map((c) => appeler('POST', `/commandes/${c.id}/accepter`, { version: c.version })));
  assert.deepEqual(r.map((x) => x.statusCode).sort(), [200, 409, 409]);
  assert.match(r.find((x) => x.statusCode === 409)!.json().message, /Il reste 150 poulets à réserver/);
  assert.deepEqual([(await lire(o)).gardes, await stock(o)], [250, 400]);
});

test('le nombre annoncé ne descend pas sous ce qui est réservé, même avec « Annuler »', async () => {
  const o = await arrivage(300);
  const { action } = await demander('POST', `/offres/${o}/stock`, { stock: 400 });
  const c = await reservee(o, 350);
  await demander('POST', `/offres/${o}/stock`, { stock: 349 }, 409);
  await demander('POST', `/offres/${o}/stock`, { variation: -51 }, 409);
  await annuler(action, 409);
  assert.equal(await stock(o), 400);
  await demander('POST', `/offres/${o}/stock`, { stock: 350 });
  await agir(c, 'annuler');
  await demander('POST', `/offres/${o}/stock`, { stock: 10 });
});

test('annuler une réservation libère les poulets, et l’avance reste « à régler » avec sa note', async () => {
  const o = await arrivage(200);
  let c = await reservee(o, 200);
  const { action, commande } = await agir(c, 'annuler');
  assert.deepEqual([commande.statut, commande.aRegler, (await lire(o)).gardes, await stock(o), (await publique(o)).stock], ['ANNULEE', 350_000, 0, 200, 200]);
  const aRegler = async () => (await demander('GET', '/aujourdhui')).aRegler.filter((x: CommandeEspace) => x.id === c.id).length;
  assert.equal(await aRegler(), 1);
  // Les poulets libérés sont repris par un autre : « Annuler » ne peut plus les rendre au premier.
  const autre = await accepter(o, 200);
  await annuler(action, 409);
  await agir(autre, 'annuler');
  const r = await agir(commande, 'regler', { note: ' gardé pour la prochaine commande ' });
  c = r.commande;
  assert.deepEqual([c.aRegler, c.recu, c.reglements.map((x) => [x.montant, x.note, jourDakar(new Date(x.faitLe))]), await aRegler()], [0, 350_000, [[350_000, 'gardé pour la prochaine commande', dans(0)]], 0]);
  await agir(c, 'regler', {}, 409);
  await annuler(r.action);
  assert.deepEqual([(await relire(c)).reglements, await aRegler()], [[], 1]);
});

test('annuler sans concurrence, puis « Annuler » : la réservation revient', async () => {
  const o = await arrivage(100), c = await reservee(o, 100);
  await annuler((await agir(c, 'annuler')).action);
  const x = await relire(c);
  assert.deepEqual([x.statut, x.reserveeSurId, x.aRegler, (await lire(o)).gardes], ['RESERVEE', o, 0, 100]);
});

test('trop payé : une réduction laisse la différence « à régler », même sous 50 poulets', async () => {
  const o = await arrivage(400);
  let c = await reservee(o, 200); // 700 000 F, avance 350 000 F
  await agir(c, 'reduire', { quantite: 200 }, 400);
  c = (await agir(c, 'reduire', { quantite: 150 })).commande;
  assert.deepEqual([c.statut, c.total, c.reste, c.aRegler, (await lire(o)).gardes], ['RESERVEE', 525_000, 175_000, 0, 150], 'l’avance couvre encore une partie du total');
  const r = await agir(c, 'reduire', { quantite: 40 });
  c = r.commande;
  assert.deepEqual([c.statut, c.total, c.avance, c.recu, c.reste, c.aRegler, c.parts.map((p) => p.quantite)], ['RESERVEE', 140_000, 0, 350_000, 0, 210_000, [40]]);
  assert.ok((await demander('GET', '/aujourdhui')).aRegler.some((x: CommandeEspace) => x.id === c.id && x.aRegler === 210_000));
  await annuler(r.action);
  assert.deepEqual([(await relire(c)).quantite, (await relire(c)).aRegler, (await lire(o)).gardes], [150, 0, 150]);
  c = (await agir(await relire(c), 'reduire', { quantite: 40 })).commande;
  c = (await agir(c, 'regler', { note: 'rendu par Wave' })).commande;
  assert.deepEqual([c.aRegler, c.reste, c.recu], [0, 0, 350_000]);
  c = (await agir(c, 'annuler')).commande;
  assert.equal(c.aRegler, 140_000, 'annulée ensuite : seulement ce qui n’est pas encore réglé');
});

test('une réduction peut suffire à compléter l’avance déjà commencée', async () => {
  const o = await arrivage(200);
  let c = await accepter(o, 100);
  c = (await payer(c, 100_000)).commande;
  c = (await agir(c, 'reduire', { quantite: 60 })).commande;
  assert.deepEqual([c.statut, c.avance, c.avanceManquante], ['AVANCE_ATTENDUE', 105_000, 5000]);
  c = (await agir(c, 'reduire', { quantite: 55 })).commande;
  assert.deepEqual([c.statut, c.avance, (await lire(o)).gardes], ['RESERVEE', 96_250, 55]);
});

test('avance barrée : retour à « Avance attendue », et les poulets restent gardés', async () => {
  const o = await arrivage(100), c = await reservee(o, 60);
  const { action, commande } = await demander('POST', `/commandes/${c.id}/sommes/${c.sommes[0]!.id}/barrer`, { version: c.version, raison: 'Chèque refusé' });
  assert.deepEqual([commande.statut, commande.avanceManquante, commande.reserveeSurId, (await lire(o)).gardes, (await publique(o)).stock], ['AVANCE_ATTENDUE', 105_000, o, 60, 40]);
  await annuler(action);
  assert.deepEqual([(await relire(c)).statut, (await relire(c)).recu], ['RESERVEE', 105_000]);
});

test('barrer une petite somme en trop ne change pas « Réservée »', async () => {
  const o = await arrivage(100);
  let c = await reservee(o, 60);
  c = (await payer(c, 5000)).commande;
  const r = await demander('POST', `/commandes/${c.id}/sommes/${c.sommes[1]!.id}/barrer`, { version: c.version, raison: 'Erreur' });
  assert.deepEqual([r.commande.statut, r.commande.recu], ['RESERVEE', 105_000]);
});

test('rouvrir : seulement sans argent reçu, et les poulets sont libérés', async () => {
  const o = await arrivage(100);
  let c = (await agir(await accepter(o, 30), 'rouvrir')).commande;
  assert.deepEqual([c.statut, c.parts, (await lire(o)).gardes], ['NOUVELLE', [], 0]);
  c = await reservee(o, 60);
  await agir(c, 'rouvrir', {}, 409);
});

test('le site montre ce qu’il reste à réserver, puis plus rien, et le serveur refuse ce qui dépasse', async () => {
  const o = await arrivage(400);
  await accepter(o, 120);
  assert.deepEqual([(await publique(o)).stock, (await publique(o)).stockReference], [280, 400]);
  const essai = async (quantite: number) => { const r = await surLeSite('/commandes', envoi(o, quantite), `41.82.8.${++ip}`); return [r.statusCode, r.json().reste]; };
  const avant = (await demander('GET', '/commandes')).total;
  assert.deepEqual(await essai(281), [409, 280]);
  const c = await demande(o, 280);
  await agir(c, 'accepter');
  assert.equal((await publique(o)).stock, 0);
  assert.deepEqual(await essai(1), [409, 0], 'complet : refusé même si le téléphone l’envoie quand même');
  assert.equal((await demander('GET', '/commandes')).total, avant + 1, 'une demande refusée n’est pas enregistrée');
  // Une offre présente garde sa règle : plus que le stock est accepté, Babacar réunit plusieurs éleveurs.
  await demande(await offre(await nouveauType(), 5), 50);
});

test('le site ne reçoit aucun prix, aucun éleveur et aucun client d’un arrivage réservé', async () => {
  const o = await arrivage(400);
  await reservee(o, 120);
  for (const url of ['/api/public/offres', `/api/public/offres/${o}`, '/api/public/accueil']) assert.doesNotMatch((await app.inject(url)).body, /Essai|VL-|Modou|prix|marge|gardes|reservations|prevus|compte|commande|3000|3500/i, url);
  const refus = await surLeSite('/commandes', envoi(o, 399), '41.82.9.1');
  assert.deepEqual(Object.keys(refus.json()).sort(), ['message', 'reste']);
  assert.equal((await app.inject(`/api/espace/offres/${o}/reservations`)).statusCode, 401);
});

test('« Réservée » compte partout : aujourd’hui, liste, recherche, fiche client et bénéfices', async () => {
  const o = await arrivage(100), tel = numero(), avant = await demander('GET', '/benefices');
  let c = await accepter(o, 60, { telephone: tel, nom: 'Hôtel Réservé' });
  c = (await payer(c, c.avance)).commande;
  const attente = async () => (await demander('GET', '/aujourdhui')).enAttente.some((x: CommandeEspace) => x.id === c.id);
  assert.equal(await attente(), false, 'l’arrivage est dans dix jours');
  await base.query('UPDATE offre SET disponible_le = $2 WHERE id = $1', [o, dans(0)]);
  assert.equal(await attente(), true, 'attendue aujourd’hui');
  const a = await demander('GET', '/aujourdhui');
  assert.ok(![...a.demandes, ...a.aLivrer, ...a.aConfirmer, ...a.aRegler].some((x: CommandeEspace) => x.id === c.id));
  const l = await demander('GET', '/commandes?statut=RESERVEE');
  assert.ok(l.comptes.RESERVEE === l.commandes.length && l.commandes.some((x: CommandeEspace) => x.id === c.id));
  assert.equal((await demander('GET', '/recherche?q=hotel%20reserve')).commandes[0].statut, 'RESERVEE');
  assert.deepEqual((await demander('GET', '/clients')).clients.filter((x: { id: number }) => x.id === c.clientId).map((x: { commandes: number; poulets: number }) => [x.commandes, x.poulets]), [[1, 60]]);
  const apres = await demander('GET', '/benefices');
  assert.deepEqual([apres.gagne, apres.poulets, apres.resteAEncaisser], [avant.gagne, avant.poulets, avant.resteAEncaisser], 'pas livrée : ni bénéfice, ni reste à encaisser');
});

test('effacer un client : refusé avec une réservation ouverte ou de l’argent à régler', async () => {
  const o = await arrivage(200), tel = numero();
  let c = await accepter(o, 60, { telephone: tel, nom: 'CLIENT-RESERVE' });
  await assert.rejects(effacerClient(base, tel), /Avance attendue/);
  c = (await payer(c, c.reste)).commande;
  await assert.rejects(effacerClient(base, tel), /Réservée/);
  c = (await agir(c, 'reduire', { quantite: 10 })).commande;
  await demander('POST', `/offres/${o}/arriver`, { stock: 200 });
  c = (await agir(await relire(c), 'livrer')).commande;
  assert.deepEqual([c.statut, c.aRegler], ['TERMINEE', 175_000]);
  await assert.rejects(effacerClient(base, tel), /175 000 F à régler avec le client/);
  await agir(c, 'regler', { note: 'CLIENT-RESERVE, rendu par Wave' });
  await effacerClient(base, tel);
  const x = await relire(c);
  assert.deepEqual([x.nom, x.recu, x.reglements.map((r) => [r.montant, r.note])], ['Client effacé', 210_000, [[175_000, null]]], 'le montant reste, pas la note');
});

test('une demande où Babacar a choisi d’autres éleveurs ne garde rien sur l’arrivage', async () => {
  const t = await nouveauType(), present = await offre(t, 50), o = await offre(t, 100, { disponibleLe: dans(5) });
  let c = await demande(o, 30);
  c = await changer(c, { parts: [{ offreId: present, quantite: 30 }] });
  c = (await agir(c, 'accepter')).commande;
  assert.deepEqual([c.statut, c.reserveeSurId, await stock(present), (await lire(o)).gardes], ['CONFIRMEE', null, 20, 0]);
  await changer(await demande(o, 5), { parts: [{ offreId: o, quantite: 5 }] }, 409);
});

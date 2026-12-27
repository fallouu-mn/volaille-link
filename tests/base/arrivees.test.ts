import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { jourDakar } from '../../partage/metier.ts';
import type { Arrivee, CommandeEspace, OffreEspace, ReservationsArrivage } from '../../partage/modeles.ts';
import { ouvrirEspace } from './espace.ts';

const { base, app, appeler, demander, nouveauType, offre, agir, relire, stock, mouvements, annuler, payer, surLeSite, envoi, fermer } = await ouvrirEspace('arrivees');
after(fermer);
const dans = (j: number): string => jourDakar(new Date(Date.now() + j * 86_400_000));
let ip = 0;
const accepter = async (offreId: number, quantite: number): Promise<CommandeEspace> => {
  const { reference } = (await surLeSite('/commandes', envoi(offreId, quantite), `41.82.6.${++ip}`)).json();
  return (await agir((await demander('GET', '/commandes')).commandes.find((c: CommandeEspace) => c.reference === reference), 'accepter')).commande;
};
const reservee = async (offreId: number, quantite: number): Promise<CommandeEspace> => { const c = await accepter(offreId, quantite); return c.avance ? (await payer(c, c.avance)).commande : c; };
const arriver = (id: number, nombre: number, attendu = 200): Promise<Arrivee> => demander('POST', `/offres/${id}/arriver`, { stock: nombre }, attendu);
const lire = async (id: number): Promise<OffreEspace> => (await demander('GET', '/offres')).find((o: OffreEspace) => o.id === id);
const surLeSiteStock = async (id: number): Promise<number | null> => { const r = await app.inject(`/api/public/offres/${id}`); return r.statusCode === 200 ? r.json().stock : null; };
const statut = async (c: CommandeEspace): Promise<string> => (await relire(c)).statut;
const somme = async (id: number): Promise<number> => (await mouvements(id)).reduce((t, [n]) => t + n, 0);

test('assez de poulets : tout est confirmé d’un coup, le stock baisse une seule fois, même avec un double appui', async () => {
  const t = await nouveauType(), o = await offre(t, 400, { disponibleLe: dans(4) });
  const a = await reservee(o, 120), b = await reservee(o, 30);
  assert.equal(await stock(o), 400);
  const r = await Promise.all([1, 2, 3].map(() => appeler('POST', `/offres/${o}/arriver`, { stock: 380 })));
  assert.deepEqual(r.map((x) => x.statusCode).sort(), [200, 409, 409]);
  const fait = r.find((x) => x.statusCode === 200)!.json() as Arrivee;
  assert.deepEqual([fait.confirmees, fait.aDecider, fait.offre.disponibleLe], [2, 0, null]);
  assert.deepEqual([await statut(a), await statut(b), await stock(o), await surLeSiteStock(o)], ['CONFIRMEE', 'CONFIRMEE', 230, 230]);
  assert.deepEqual(await mouvements(o), [[400, 'CREATION'], [-20, 'CORRECTION'], [-120, 'COMMANDE'], [-30, 'COMMANDE']]);
  const x = await relire(a);
  assert.deepEqual([x.parts.map((p) => [p.quantite, p.prixEleveur]), x.reserveeSurId, Boolean(x.confirmeeLe), x.reste], [[[120, 3000]], null, true, 210_000]);
  await arriver(o, 380, 409);
});

test('« Annuler » une arrivée ramène le nombre annoncé et toutes les réservations', async () => {
  const o = await offre(await nouveauType(), 400, { disponibleLe: dans(4) }), a = await reservee(o, 120), b = await accepter(o, 100);
  const { action, confirmees, aDecider } = await arriver(o, 390);
  assert.deepEqual([confirmees, aDecider, await stock(o)], [1, 1, 270]);
  await annuler(action);
  const l = await lire(o);
  assert.deepEqual([l.stock, l.disponibleLe, l.compteLe, l.gardes, await statut(a), await statut(b), await surLeSiteStock(o), await somme(o)], [400, dans(4), null, 220, 'RESERVEE', 'AVANCE_ATTENDUE', 180, 400]);
  await annuler(action, 409);
  // On recompte : la commande est confirmée une seule fois.
  await arriver(o, 390);
  assert.deepEqual([await statut(a), await stock(o), await somme(o)], ['CONFIRMEE', 270, 270]);
});

test('comptés avant la date prévue, puis « Annuler » : la date, le nombre annoncé et les réservations reviennent', async () => {
  // Assez de poulets, puis pas assez : les deux suites possibles d'un comptage.
  for (const arrives of [390, 150]) {
    const o = await offre(await nouveauType(), 400, { disponibleLe: dans(4) }), a = await reservee(o, 120), b = await accepter(o, 100), c = await reservee(o, 30);
    const photo = async () => {
      const l = await lire(o);
      return { offre: [l.stock, l.disponibleLe, l.compteLe, l.prevus, l.arrives, l.gardes, l.reservations], site: await surLeSiteStock(o), mouvements: await somme(o),
        commandes: (await Promise.all([a, b, c].map(relire))).map((x) => [x.statut, x.quantite, x.reserveeSurId, x.arrivageLe, x.recu, x.confirmeeLe, x.parts.map((p) => [p.offreId, p.quantite])]) };
    };
    const avant = await photo();
    assert.deepEqual(avant.offre, [400, dans(4), null, null, null, 250, 3]);
    const { action, confirmees, aDecider } = await arriver(o, arrives);
    assert.deepEqual([confirmees, aDecider, await stock(o)], arrives === 390 ? [2, 1, 240] : [0, 3, 150]);
    assert.notDeepEqual(await photo(), avant);
    await annuler(action);
    assert.deepEqual(await photo(), avant, `${arrives} arrivés, puis annulé`);
  }
});

test('« Annuler » une arrivée est refusé si une commande a changé depuis, sans rien changer', async () => {
  const o = await offre(await nouveauType(), 100, { disponibleLe: dans(4) }), a = await reservee(o, 20), b = await reservee(o, 30);
  const { action } = await arriver(o, 100);
  await agir(await relire(b), 'livrer');
  await annuler(action, 409);
  assert.deepEqual([await statut(a), await statut(b), await stock(o)], ['CONFIRMEE', 'LIVREE', 50]);
});

test('il en manque : personne n’est servi tout seul, et rien n’est en vente avant la dernière décision', async () => {
  const t = await nouveauType(), ailleurs = await offre(t, 90, { prixEleveur: 3100 }), o = await offre(t, 400, { disponibleLe: dans(4) });
  const a = await reservee(o, 100), b = await reservee(o, 150), c = await reservee(o, 100), d = await reservee(o, 50);
  const r = await arriver(o, 300);
  assert.deepEqual([r.confirmees, r.aDecider, r.offre.prevus, r.offre.arrives, r.offre.gardes, r.offre.stock], [0, 4, 400, 300, 400, 300]);
  const encore = (await demander('GET', `/offres/${o}/reservations`)) as ReservationsArrivage;
  assert.deepEqual(encore.reservations.map((x) => [x.id, x.quantite, x.recu, x.statut]), [a, b, c, d].map((x) => [x.id, x.quantite, x.recu, 'RESERVEE']));
  assert.equal(await surLeSiteStock(o), null);
  // Une autre commande ne peut pas prendre ces poulets, et aucune réservation n'est acceptée en plus.
  assert.ok(!(await demander('GET', `/commandes/${a.id}`)).offres.some((x: { offreId: number }) => x.offreId === ailleurs + 1 && x.offreId !== o));

  await agir(a, 'servir'); // servir
  assert.deepEqual([await statut(a), await stock(o)], ['CONFIRMEE', 200]);
  await agir(a, 'servir', {}, 409); // double appui
  await agir(b, 'reduire', { quantite: 201 }, 400);
  const reduite = (await agir(b, 'reduire', { quantite: 60 })).commande; // réduire
  assert.deepEqual([reduite.statut, reduite.total, reduite.aRegler, await stock(o)], ['CONFIRMEE', 210_000, 52_500, 140]);
  // Compléter chez un autre éleveur : le total doit être juste, et le stock suffisant.
  await agir(c, 'completer', { parts: [{ offreId: o, quantite: 50 }] }, 409);
  await agir(c, 'completer', { parts: [{ offreId: o, quantite: 9 }, { offreId: ailleurs, quantite: 91 }] }, 409);
  assert.deepEqual([await statut(c), await stock(o), await stock(ailleurs)], ['RESERVEE', 140, 90]);
  const complete = (await agir(c, 'completer', { parts: [{ offreId: o, quantite: 60 }, { offreId: ailleurs, quantite: 40 }] })).commande;
  assert.deepEqual([complete.statut, complete.coutEleveurs, await stock(o), await stock(ailleurs)], ['CONFIRMEE', 304_000, 80, 50]);
  assert.equal(await surLeSiteStock(o), null, 'il reste une réservation à régler');
  const fin = await agir(d, 'annuler'); // annuler
  assert.deepEqual([fin.commande.aRegler, await stock(o), await surLeSiteStock(o)], [87_500, 80, 80], 'tout est réglé : le reste est en vente');
  assert.deepEqual([await somme(o), await somme(ailleurs)], [80, 50]);

  // « Annuler » la dernière décision rouvre le règlement.
  await annuler(fin.action);
  const l = await lire(o);
  assert.deepEqual([l.disponibleLe, l.gardes, l.stock, await surLeSiteStock(o), await statut(d)], [dans(4), 50, 80, null, 'RESERVEE']);
  await agir(await relire(d), 'servir');
  assert.deepEqual([await stock(o), await surLeSiteStock(o)], [30, 30]);
});

test('« Annuler » chaque décision remet le stock et la réservation', async () => {
  const t = await nouveauType(), ailleurs = await offre(t, 100), o = await offre(t, 200, { disponibleLe: dans(4) });
  const a = await reservee(o, 80), b = await reservee(o, 100);
  await arriver(o, 90);
  for (const [quoi, corps] of [['servir', {}], ['reduire', { quantite: 20 }], ['completer', { parts: [{ offreId: o, quantite: 10 }, { offreId: ailleurs, quantite: 70 }] }], ['annuler', {}]] as const) {
    await annuler((await agir(await relire(a), quoi, corps)).action);
    const x = await relire(a);
    assert.deepEqual([x.statut, x.quantite, x.aRegler, x.parts.map((p) => [p.offreId, p.quantite]), await stock(o), await stock(ailleurs), (await lire(o)).gardes], ['RESERVEE', 80, 0, [[o, 80]], 90, 100, 180], quoi);
  }
  assert.equal(await statut(b), 'RESERVEE');
});

test('avance pas reçue à l’arrivée : les payées sont confirmées, Babacar décide pour les autres', async () => {
  const o = await offre(await nouveauType(), 400, { disponibleLe: dans(4) });
  const payee = await reservee(o, 100), attend = await accepter(o, 80), partie = await accepter(o, 60), paieApres = await accepter(o, 50);
  await payer(partie, 50_000);
  const r = await arriver(o, 400);
  assert.deepEqual([r.confirmees, r.aDecider, await statut(payee), await stock(o), await surLeSiteStock(o)], [1, 3, 'CONFIRMEE', 300, null]);
  assert.deepEqual([await statut(attend), await statut(partie), (await lire(o)).gardes], ['AVANCE_ATTENDUE', 'AVANCE_ATTENDUE', 190]);
  await agir(attend, 'servir', {}, 409);
  // Noter l'avance : il y a assez de poulets, la commande est confirmée.
  assert.equal((await payer(paieApres, paieApres.avance)).commande.statut, 'CONFIRMEE');
  assert.equal(await stock(o), 250);
  // Annuler : l'argent déjà reçu est à régler.
  assert.equal((await agir(await relire(partie), 'annuler')).commande.aRegler, 50_000);
  assert.equal(await surLeSiteStock(o), null);
  // Attendre sans garder : la commande reste ouverte, ses poulets sont en vente.
  const { action, commande } = await agir(attend, 'attendre');
  assert.deepEqual([commande.statut, commande.reserveeSurId, commande.parts, await surLeSiteStock(o)], ['AVANCE_ATTENDUE', null, [], 250]);
  await annuler(action);
  assert.deepEqual([(await relire(attend)).reserveeSurId, await surLeSiteStock(o)], [o, null]);
  await agir(await relire(attend), 'attendre');
  // Son avance arrive plus tard : elle est notée, et Babacar choisit les éleveurs.
  const plusTard = await payer(await relire(attend), attend.avance);
  assert.deepEqual([plusTard.commande.statut, Boolean(plusTard.probleme)], ['AVANCE_ATTENDUE', true]);
  assert.ok((await demander('GET', '/aujourdhui')).aConfirmer.some((x: CommandeEspace) => x.id === attend.id));
});

test('il en manque et l’avance arrive : c’est toujours Babacar qui choisit qui est servi', async () => {
  const o = await offre(await nouveauType(), 200, { disponibleLe: dans(4) }), a = await reservee(o, 100), b = await accepter(o, 100);
  await arriver(o, 120);
  assert.equal((await payer(b, b.avance)).commande.statut, 'RESERVEE');
  assert.deepEqual([await stock(o), await statut(a)], [120, 'RESERVEE']);
});

test('aucun poulet n’arrive, puis nouvelle date : les réservations restent et la liste des clients est là', async () => {
  const o = await offre(await nouveauType(), 300, { disponibleLe: dans(2) }), a = await reservee(o, 100), b = await accepter(o, 60);
  await surLeSite('/commandes', envoi(o, 10, { nom: 'Pas encore accepté' }), '41.82.5.1');
  const r = await arriver(o, 0);
  assert.deepEqual([r.confirmees, r.aDecider, r.offre.stock, r.offre.arrives, r.offre.disponibleLe, await surLeSiteStock(o)], [0, 2, 0, 0, dans(2), null]);
  await demander('POST', `/offres/${o}/terminer`, undefined, 409);
  const { action } = await demander('PATCH', `/offres/${o}`, { disponibleLe: dans(9) });
  const lu = await lire(o);
  assert.deepEqual([lu.stock, lu.disponibleLe, lu.compteLe, lu.gardes, await surLeSiteStock(o)], [300, dans(9), null, 160, 140]);
  assert.deepEqual([await statut(a), await statut(b)], ['RESERVEE', 'AVANCE_ATTENDUE']);
  const l = (await demander('GET', `/offres/${o}/reservations`)) as ReservationsArrivage;
  assert.deepEqual([l.reservations.map((x) => x.id), l.demandes.map((x) => x.nom), l.reservations.every((x) => x.telephone)], [[a.id, b.id], ['Pas encore accepté'], true]);
  await annuler(action);
  assert.deepEqual([(await lire(o)).stock, (await lire(o)).arrives, await surLeSiteStock(o)], [0, 0, null]);
  await demander('PATCH', `/offres/${o}`, { disponibleLe: dans(9) });
  await arriver(o, 300);
  assert.deepEqual([await statut(a), await stock(o), await somme(o)], ['CONFIRMEE', 200, 200]);
});

test('aucun poulet n’arrive : chaque réservation se règle, puis Babacar termine', async () => {
  const t = await nouveauType(), ailleurs = await offre(t, 100), o = await offre(t, 200, { disponibleLe: dans(2) }), a = await reservee(o, 100), b = await reservee(o, 40);
  await arriver(o, 0);
  await agir(b, 'servir', {}, 409);
  await agir(b, 'reduire', { quantite: 1 }, 409);
  assert.equal((await agir(a, 'completer', { parts: [{ offreId: ailleurs, quantite: 100 }] })).commande.statut, 'CONFIRMEE');
  await agir(b, 'annuler');
  assert.deepEqual([(await lire(o)).disponibleLe, await surLeSiteStock(o)], [dans(2), null], 'une nouvelle date est encore possible');
  await demander('POST', `/offres/${o}/terminer`);
  assert.deepEqual([(await lire(o)).disponibleLe, await surLeSiteStock(o), await stock(ailleurs)], [null, 0, 0]);
});

test('une partie est arrivée : pas de nouvelle date, mais Babacar peut corriger son compte', async () => {
  const o = await offre(await nouveauType(), 100, { disponibleLe: dans(2) }), a = await reservee(o, 100);
  await arriver(o, 80);
  await demander('PATCH', `/offres/${o}`, { disponibleLe: dans(9) }, 409);
  const { action } = await demander('POST', `/offres/${o}/stock`, { stock: 100 });
  assert.equal((await lire(o)).arrives, 100);
  await annuler(action);
  assert.deepEqual([(await lire(o)).arrives, (await lire(o)).stock], [80, 80]);
  await demander('POST', `/offres/${o}/stock`, { stock: 100 });
  await agir(a, 'servir');
  assert.deepEqual([await stock(o), await somme(o), (await lire(o)).disponibleLe], [0, 0, null]);
});

test('pendant le règlement, une nouvelle demande n’est pas acceptée sur cet arrivage', async () => {
  const o = await offre(await nouveauType(), 100, { disponibleLe: dans(2) });
  await reservee(o, 60);
  const { reference } = (await surLeSite('/commandes', envoi(o, 10), '41.82.5.2')).json();
  await arriver(o, 50);
  const d = (await demander('GET', '/commandes')).commandes.find((c: CommandeEspace) => c.reference === reference);
  await agir(d, 'accepter', {}, 409);
  assert.equal((await surLeSite('/commandes', envoi(o, 1), '41.82.5.3')).statusCode, 404);
});

test('« Annuler » une réservation annulée, après l’arrivée : elle revient à régler, sans toucher au stock', async () => {
  const o = await offre(await nouveauType(), 100, { disponibleLe: dans(2) }), a = await reservee(o, 60);
  const { action } = await agir(a, 'annuler');
  await arriver(o, 100);
  assert.equal(await surLeSiteStock(o), 100);
  await annuler(action);
  assert.deepEqual([await statut(a), await stock(o), await surLeSiteStock(o), (await lire(o)).gardes], ['RESERVEE', 100, null, 60]);
});

test('la base elle-même refuse une réservation sans arrivage', async () => {
  const o = await offre(await nouveauType(), 100, { disponibleLe: dans(2) }), a = await reservee(o, 60);
  await assert.rejects(base.query('UPDATE commande SET reservee_sur_id = NULL WHERE id = $1', [a.id]), /reservee_sur_un_arrivage/);
  await assert.rejects(base.query(`UPDATE commande SET statut = 'CONFIRMEE' WHERE id = $1`, [a.id]), /garde_avant_confirmation/);
});

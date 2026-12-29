import assert from 'node:assert/strict';
import { after, describe, test } from 'node:test';
import { jourDakar } from '../../partage/metier.ts';
import type { CommandeEspace } from '../../partage/modeles.ts';
import { ouvrirEspace } from './espace.ts';

const { base, app, eleveurs, appeler, demander, nouveauType, offre, commander, agir, changer, relire, stock, mouvements, annuler, payer, fermer } = await ouvrirEspace('commandes');
after(fermer);

// Chaque essai a son propre type de poulet, donc ses propres stocks : ils peuvent tourner en même temps.
describe('commandes', { concurrency: 5 }, () => {
test('toutes les routes des commandes sont fermées sans session', async () => {
  for (const [method, url] of [['GET', 'commandes'], ['POST', 'commandes'], ['GET', 'commandes/1'], ['PATCH', 'commandes/1'], ['POST', 'commandes/1/repartir'], ['POST', 'commandes/1/accepter'], ['POST', 'commandes/1/confirmer'],
    ['POST', 'commandes/1/rouvrir'], ['POST', 'commandes/1/encaisser'], ['POST', 'commandes/1/sommes/1/barrer'], ['POST', 'commandes/1/livrer'], ['POST', 'commandes/1/annuler'], ['POST', 'commandes/1/regler'],
    ['POST', 'commandes/1/servir'], ['POST', 'commandes/1/reduire'], ['POST', 'commandes/1/completer'], ['POST', 'commandes/1/attendre'], ['POST', 'offres/1/arriver'], ['POST', 'offres/1/terminer'], ['GET', 'offres/1/reservations'],
    ['GET', 'aujourdhui'], ['GET', 'benefices'], ['GET', 'clients'], ['GET', 'recherche?q=a']] as const)
    for (const debut of ['/api/espace/', '/%61pi/%65space/']) assert.equal((await app.inject({ method, url: debut + url, headers: { origin: 'http://localhost:5173' } })).statusCode, 401, `${method} ${debut}${url}`);
});

test('50 poulets à 3 500 F, 5 000 F de transport : 20 000 F de bénéfice, 87 500 F d’avance, jusqu’à « Terminée »', async () => {
  const t = await nouveauType(), o = await offre(t, 100);
  let c = await commander(t, 50);
  assert.equal(c.prixVente, 3500, 'le prix de l’offre est proposé');
  c = await changer(c, { fraisTransport: 5000 });
  assert.deepEqual([c.total, c.marge, c.avance, c.statut], [175_000, 20_000, 87_500, 'NOUVELLE']);
  c = (await agir(c, 'accepter')).commande;
  assert.deepEqual([c.statut, await stock(o)], ['AVANCE_ATTENDUE', 100], 'le stock attend l’avance');
  await agir(c, 'livrer', {}, 409);
  c = (await payer(c, 50_000)).commande;
  assert.deepEqual([c.statut, c.recu, c.avanceManquante, await stock(o)], ['AVANCE_ATTENDUE', 50_000, 37_500, 100], 'une partie de l’avance ne confirme pas');
  assert.match((await payer(c, 125_001, 400) as unknown as { message: string }).message, /125 000 F/);
  c = (await payer(c, 37_500)).commande;
  assert.deepEqual([c.statut, c.recu, c.reste, await stock(o)], ['CONFIRMEE', 87_500, 87_500, 50]);
  assert.deepEqual(await mouvements(o), [[100, 'CREATION'], [-50, 'COMMANDE']]);
  c = (await agir(c, 'livrer')).commande;
  assert.equal(c.statut, 'LIVREE', 'il reste une somme à payer');
  c = (await payer(c, 80_000)).commande;
  assert.deepEqual([c.statut, c.reste], ['LIVREE', 7500], 'Terminée seulement quand tout est payé');
  c = (await payer(c, 7500)).commande;
  assert.deepEqual([c.statut, c.reste, c.sommes.map((s) => s.nature)], ['TERMINEE', 0, ['AVANCE', 'AVANCE', 'SOLDE', 'SOLDE']]);
  await agir(c, 'annuler', {}, 409);
});

test('49 poulets : pas d’avance, « Le client accepte » confirme et retire le stock', async () => {
  const t = await nouveauType(), o = await offre(t, 49);
  const c = (await agir(await commander(t, 49), 'accepter')).commande;
  assert.deepEqual([c.avance, c.statut, await stock(o)], [0, 'CONFIRMEE', 0]);
});

test('déjà tout payé avant la livraison : livrer termine la commande', async () => {
  const t = await nouveauType(); await offre(t, 10);
  let c = (await agir(await commander(t, 10), 'accepter')).commande;
  c = (await payer(c, c.total)).commande;
  assert.equal(c.statut, 'CONFIRMEE');
  assert.equal((await agir(c, 'livrer')).commande.statut, 'TERMINEE');
});

test('le transport dit à la livraison change le bénéfice ; zéro reste possible ; annuler remet tout', async () => {
  const t = await nouveauType(); await offre(t, 30);
  const confirmee = async () => (await agir(await commander(t, 10), 'accepter')).commande;
  let c = await confirmee();
  assert.deepEqual([c.fraisTransport, c.marge], [0, 5000]);
  for (const faux of [-1, 1.5, '2000', null]) await agir(c, 'livrer', { fraisTransport: faux }, 400);
  const r = await agir(c, 'livrer', { fraisTransport: 2000 }); c = r.commande;
  assert.deepEqual([c.statut, c.fraisTransport, c.marge, c.total], ['LIVREE', 2000, 3000, 35_000], 'le total du client ne change pas');
  await annuler(r.action); c = await relire(c);
  assert.deepEqual([c.statut, c.fraisTransport, c.marge], ['CONFIRMEE', 0, 5000]);
  c = (await agir(c, 'livrer', { fraisTransport: 0 })).commande;
  assert.deepEqual([c.statut, c.fraisTransport, c.marge], ['LIVREE', 0, 5000]);
  // Sans réponse, le transport déjà écrit reste.
  c = (await agir(await changer(await commander(t, 10), { fraisTransport: 1000 }), 'accepter')).commande;
  assert.equal((await agir(c, 'livrer')).commande.fraisTransport, 1000);
});

test('300 poulets sur 3 éleveurs : chacun perd sa part, l’annulation la remet', async () => {
  const t = await nouveauType();
  const [a, b, d] = [await offre(t, 120, { prixEleveur: 3000 }), await offre(t, 90, { eleveurId: eleveurs[1], prixEleveur: 2900 }), await offre(t, 200, { eleveurId: eleveurs[2], prixEleveur: 3100 })];
  const arrivage = await offre(t, 500, { prixEleveur: 10, disponibleLe: jourDakar(new Date(Date.now() + 5 * 86_400_000)) });
  let c = await commander(t, 300);
  const parts = (x: CommandeEspace) => Object.fromEntries(x.parts.map((p) => [p.offreId, p.quantite]));
  assert.deepEqual(parts(c), { [a]: 120, [b]: 90, [d]: 90 }, 'le moins cher d’abord, jamais un arrivage');
  await changer(c, { parts: [{ offreId: arrivage, quantite: 300 }] }, 409);
  c = (await agir(c, 'repartir')).commande;
  c = (await agir(c, 'accepter')).commande;
  c = (await payer(c, c.avance)).commande;
  assert.deepEqual([await stock(a), await stock(b), await stock(d), await stock(arrivage)], [0, 0, 110, 500]);
  c = (await agir(c, 'annuler')).commande;
  assert.deepEqual([await stock(a), await stock(b), await stock(d)], [120, 90, 200]);
  assert.deepEqual(await mouvements(d), [[200, 'CREATION'], [-90, 'COMMANDE'], [90, 'ANNULATION']]);
});

test('deux confirmations en même temps ne vendent pas deux fois', async () => {
  const t = await nouveauType(), o = await offre(t, 50);
  const meme = await commander(t, 20);
  const codes = (await Promise.all([1, 2, 3].map(() => appeler('POST', `/commandes/${meme.id}/accepter`, { version: meme.version })))).map((r) => r.statusCode);
  assert.deepEqual([codes.sort(), await stock(o)], [[200, 409, 409], 30], 'la même commande, trois appuis');
  const deux = [await commander(t, 30), await commander(t, 30)];
  const autres = (await Promise.all(deux.map((c) => appeler('POST', `/commandes/${c.id}/accepter`, { version: c.version })))).map((r) => r.statusCode);
  assert.deepEqual([autres.sort(), await stock(o)], [[200, 409], 0], 'deux commandes de 30 sur un stock de 30');
  assert.deepEqual((await mouvements(o)).map(([v]) => v), [50, -20, -30]);
});

test('la même somme envoyée deux fois n’est notée qu’une fois', async () => {
  const t = await nouveauType(); await offre(t, 10);
  const c = (await agir(await commander(t, 10), 'accepter')).commande;
  const codes = (await Promise.all([1, 2].map(() => appeler('POST', `/commandes/${c.id}/encaisser`, { version: c.version, montant: 5000, moyen: 'ESPECES' })))).map((r) => r.statusCode);
  assert.deepEqual([codes.sort(), (await relire(c)).recu], [[200, 409], 5000]);
});

test('un changement de prix de l’éleveur ne modifie pas une commande confirmée', async () => {
  const t = await nouveauType(), o = await offre(t, 100);
  let ouverte = await commander(t, 10);
  const confirmee = (await agir(await commander(t, 10), 'accepter')).commande;
  await demander('PATCH', `/offres/${o}`, { prixEleveur: 3300, prixVente: 4000 });
  const c = await relire(confirmee);
  assert.deepEqual([c.parts[0]!.prixEleveur, c.prixVente, c.marge], [3000, 3500, 5000]);
  ouverte = await relire(ouverte);
  assert.deepEqual([ouverte.parts[0]!.prixEleveur, ouverte.marge], [3300, 2000], 'avant la confirmation, le bénéfice suit le vrai prix');
  assert.equal((await agir(ouverte, 'accepter')).commande.parts[0]!.prixEleveur, 3300);
});

test('modifier une commande « Nouvelle » recalcule l’avance et les parts', async () => {
  const t = await nouveauType(), autre = await nouveauType();
  const o = await offre(t, 40), o2 = await offre(t, 40, { eleveurId: eleveurs[1], prixEleveur: 3100 }), o3 = await offre(autre, 100, { prixVente: 5000 });
  let c = await commander(t, 30);
  assert.deepEqual([c.avance, c.parts.map((p) => [p.offreId, p.quantite])], [0, [[o, 30]]]);
  c = await changer(c, { quantite: 60 });
  assert.deepEqual([c.avance, c.parts.map((p) => [p.offreId, p.quantite])], [105_000, [[o, 40], [o2, 20]]]);
  const demain = jourDakar(new Date(Date.now() + 86_400_000));
  c = await changer(c, { typeId: autre, pretACuire: false, lieu: 'Thiès', dateSouhaitee: demain });
  assert.deepEqual([c.typeId, c.pretACuire, c.lieu, c.region, c.dateSouhaitee, c.prixVente, c.parts.map((p) => [p.offreId, p.quantite])], [autre, false, 'Thiès', 'AUTRE_REGION', demain, 5000, [[o3, 60]]]);
  c = await changer(c, { livraisonClient: 20_000 });
  c = await changer(c, { lieu: 'Pikine' });
  assert.deepEqual([c.region, c.livraisonClient], ['DAKAR', 0], 'à Dakar, la livraison redevient gratuite');
  await changer(c, { quantite: 0 }, 400);
  // Trop pour le stock : on le voit, et on ne peut pas accepter.
  c = await changer(c, { quantite: 150 });
  assert.deepEqual([c.quantiteRepartie, c.repartitionComplete], [100, false]);
  assert.match((await agir(c, 'accepter', {}, 409) as unknown as { message: string }).message, /Répartissez/);
});

test('« Avance attendue » se rouvre pour corriger, sauf si une somme est reçue', async () => {
  const t = await nouveauType(), o = await offre(t, 100);
  let c = (await agir(await commander(t, 50), 'accepter')).commande;
  await changer(c, { quantite: 60 }, 409);
  c = (await agir(c, 'rouvrir')).commande;
  assert.equal(c.statut, 'NOUVELLE');
  c = await changer(c, { quantite: 60 });
  c = (await agir(c, 'accepter')).commande;
  assert.deepEqual([c.statut, c.avance], ['AVANCE_ATTENDUE', 105_000]);
  c = (await payer(c, 1000)).commande;
  assert.match((await agir(c, 'rouvrir', {}, 409) as unknown as { message: string }).message, /annulez cette commande/);
  assert.match((await demander('PATCH', `/commandes/${c.id}`, { quantite: 50 }, 409)).message, /annulez cette commande/);
  c = (await payer(c, 104_000)).commande;
  await agir(c, 'rouvrir', {}, 409);
  await changer(c, { parts: [{ offreId: o, quantite: 60 }] }, 409);
  assert.equal(await stock(o), 40);
});

test('une somme fausse est barrée avec sa raison : « Terminée » redevient « Livrée », le stock ne bouge pas', async () => {
  const t = await nouveauType(), o = await offre(t, 100);
  let c = (await agir(await commander(t, 50), 'accepter')).commande;
  c = (await payer(c, 87_500)).commande;
  c = (await agir(c, 'livrer')).commande;
  c = (await payer(c, 87_500)).commande;
  assert.equal(c.statut, 'TERMINEE');
  await base.query(`UPDATE action_annulable SET faite_le = now() - interval '1 hour' WHERE genre = 'COMMANDE' AND cible_id = $1`, [c.id]);
  const barrer = (x: CommandeEspace, somme: number, raison: string, attendu = 200) => demander('POST', `/commandes/${x.id}/sommes/${somme}/barrer`, { version: x.version, raison }, attendu);
  await barrer(c, c.sommes[1]!.id, '  ', 400);
  await barrer(c, 999_999, 'Erreur', 404);
  const avant = await mouvements(o), livree = c.livreeLe;
  c = (await barrer(c, c.sommes[1]!.id, 'Chèque refusé')).commande;
  assert.deepEqual([c.statut, c.recu, c.reste, c.sommes.length, c.sommes[1]!.raison], ['LIVREE', 87_500, 87_500, 2, 'Chèque refusé']);
  assert.ok(c.sommes[1]!.barreeLe);
  assert.deepEqual([await mouvements(o), await stock(o), c.livreeLe], [avant, 50, livree], 'ni le stock ni le mois de livraison ne changent');
  await barrer(c, c.sommes[1]!.id, 'Encore', 409);
  c = (await payer(c, 87_500)).commande;
  assert.equal(c.statut, 'TERMINEE', 'la bonne somme la termine de nouveau');
  // Confirmée, puis l'avance est barrée : elle reste confirmée, et le reste à payer remonte.
  let d = (await agir(await commander(t, 50), 'accepter')).commande;
  d = (await payer(d, 87_500)).commande;
  d = (await barrer(d, d.sommes[0]!.id, 'Mauvaise commande')).commande;
  assert.deepEqual([d.statut, d.recu, d.reste, await stock(o)], ['CONFIRMEE', 0, 175_000, 0]);
  await assert.rejects(base.query('UPDATE encaissement SET annule_le = now() WHERE annule_le IS NULL'), /barree_avec_raison/);
});

test('hors de Dakar : un montant ou « Offerte », sinon on ne peut pas accepter', async () => {
  const t = await nouveauType(); await offre(t, 100);
  let c = await commander(t, 10, { lieu: 'Saly, Mbour' });
  assert.match((await agir(c, 'accepter', {}, 409) as unknown as { message: string }).message, /Offerte/);
  await changer(c, { livraisonClient: 5000, livraisonOfferte: true }, 400);
  c = await changer(c, { livraisonOfferte: true });
  assert.deepEqual([c.livraisonOfferte, c.total], [true, 35_000]);
  c = await changer(c, { livraisonClient: 5000 });
  assert.deepEqual([c.livraisonOfferte, c.total], [false, 40_000], 'un montant remplace « Offerte »');
  c = await changer(c, { livraisonOfferte: true });
  assert.deepEqual([c.livraisonClient, (await agir(c, 'accepter')).commande.statut], [0, 'CONFIRMEE']);
  await assert.rejects(base.query(`UPDATE commande SET livraison_offerte = false WHERE id = $1`, [c.id]), /livraison_decidee/);
});

test('avance reçue mais plus assez de poulets : la somme est gardée, Babacar refait les parts', async () => {
  const t = await nouveauType(), o = await offre(t, 50);
  let c = (await agir(await commander(t, 50), 'accepter')).commande;
  await demander('POST', `/offres/${o}/stock`, { stock: 20 });
  const r = await payer(c, 87_500);
  c = r.commande;
  assert.match(r.probleme!, /plus assez de poulets chez Modou : il en faut 50, il en reste 20/);
  assert.deepEqual([c.statut, c.recu, await stock(o)], ['AVANCE_ATTENDUE', 87_500, 20]);
  assert.ok((await demander('GET', '/aujourdhui')).aConfirmer.some((x: CommandeEspace) => x.id === c.id));
  await agir(c, 'confirmer', {}, 409);
  const o2 = await offre(t, 40, { eleveurId: eleveurs[1] });
  c = await changer(c, { parts: [{ offreId: o, quantite: 20 }, { offreId: o2, quantite: 30 }] });
  c = (await agir(c, 'confirmer')).commande;
  assert.deepEqual([c.statut, await stock(o), await stock(o2)], ['CONFIRMEE', 0, 10]);
});

test('vendre au prix de l’éleveur ou moins est permis pour une commande, et la perte est visible', async () => {
  const t = await nouveauType(); await offre(t, 10);
  const c = await changer(await commander(t, 10), { prixVente: 2900 });
  assert.equal(c.marge, -1000);
  assert.equal((await agir(c, 'accepter')).commande.statut, 'CONFIRMEE');
});

test('« Annuler » remet la commande, l’argent et le stock comme avant', async () => {
  const t = await nouveauType(), o = await offre(t, 50);
  let c = (await agir(await commander(t, 50), 'accepter')).commande;
  const paye = await payer(c, 87_500);
  assert.equal(await stock(o), 0);
  await annuler(paye.action);
  c = await relire(c);
  assert.deepEqual([c.statut, c.recu, c.sommes.length, await stock(o)], ['AVANCE_ATTENDUE', 0, 1, 50], 'la somme est barrée, pas effacée');
  const refait = await payer(c, 87_500), livre = await agir(refait.commande, 'livrer');
  await annuler(refait.action, 409); // une action plus récente a changé la commande
  await annuler(livre.action);
  c = await relire(c);
  assert.deepEqual([c.statut, c.livreeLe], ['CONFIRMEE', null]);
  const annulee = await agir(c, 'annuler');
  assert.equal(await stock(o), 50);
  await annuler(annulee.action);
  assert.deepEqual([(await relire(c)).statut, await stock(o)], ['CONFIRMEE', 0]);
  // Les poulets remis ont été vendus entre-temps : on ne peut plus revenir.
  const encore = await agir(await relire(c), 'annuler');
  await demander('POST', `/offres/${o}/stock`, { stock: 10 });
  await annuler(encore.action, 409);
  assert.deepEqual([(await relire(c)).statut, await stock(o)], ['ANNULEE', 10]);
});

test('un écran dépassé ne peut pas accepter', async () => {
  const t = await nouveauType(); await offre(t, 10);
  const vue = await commander(t, 5);
  await changer(vue, { prixVente: 3000 });
  assert.match((await agir(vue, 'accepter', {}, 409) as unknown as { message: string }).message, /vient de changer/);
});
});

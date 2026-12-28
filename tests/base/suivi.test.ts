import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { jourDakar } from '../../partage/metier.ts';
import type { CommandeEspace } from '../../partage/modeles.ts';
import { transaction } from '../../serveur/base.ts';
import { creerCommande, lireCommande } from '../../serveur/commandes.ts';
import { ouvrirEspace } from './espace.ts';

const { base, app, eleveurs, appeler, demander, nouveauType, offre, saisie, commander, agir, changer, stock, annuler, payer, fermer } = await ouvrirEspace('suivi');
after(fermer);

test('argent à régler : visible dans « Aujourd’hui » jusqu’à « C’est réglé »', async () => {
  const t = await nouveauType(), o = await offre(t, 60);
  const aRegler = async () => (await demander('GET', '/aujourdhui')).aRegler.map((x: CommandeEspace) => [x.id, x.aRegler]);
  let c = (await agir(await commander(t, 60), 'accepter')).commande;
  c = (await payer(c, c.avance)).commande;
  await agir(c, 'regler', {}, 409);
  c = (await agir(c, 'annuler')).commande;
  assert.deepEqual([c.statut, c.aRegler, await stock(o)], ['ANNULEE', 105_000, 60]);
  assert.deepEqual(await aRegler(), [[c.id, 105_000]]);
  const { commande, action } = await agir(c, 'regler');
  assert.deepEqual([commande.aRegler, commande.recu, commande.sommes.length], [0, 105_000, 1], 'la somme reste dans l’historique');
  assert.deepEqual(commande.reglements.map((r) => [r.montant, r.note]), [[105_000, null]]);
  assert.deepEqual(await aRegler(), []);
  await agir(commande, 'regler', {}, 409);
  await demander('POST', `/commandes/${c.id}/sommes/${commande.sommes[0]!.id}/barrer`, { version: commande.version, raison: 'Erreur' }, 409);
  await annuler(action);
  assert.equal((await aRegler()).length, 1, '« Annuler » la remet');
  // Une annulation sans argent reçu n'a rien à rendre.
  const vide = (await agir(await commander(t, 60), 'annuler')).commande;
  assert.equal(vide.aRegler, 0);
  assert.equal((await aRegler()).length, 1);
});

test('bénéfice : à partir de la livraison, dans son mois à Dakar, avec le reste à encaisser à part', async () => {
  const t = await nouveauType(); await offre(t, 100); await offre(t, 100, { eleveurId: eleveurs[1], prixEleveur: 3100 });
  const lire = (mois: string) => demander('GET', `/benefices?mois=${mois}`);
  let c = await commander(t, 40);
  c = await changer(c, { fraisTransport: 2000, parts: (await demander('GET', `/commandes/${c.id}`)).offres.filter((o: { typeId: number }) => o.typeId === t).map((o: { offreId: number }, i: number) => ({ offreId: o.offreId, quantite: i ? 10 : 30 })) });
  c = (await agir(c, 'accepter')).commande;
  assert.equal(c.marge, 17_000);
  const mois = jourDakar().slice(0, 7), dedans = async (m: string) => (await lire(m)).commandes.some((x: CommandeEspace) => x.id === c.id);
  assert.equal(await dedans(mois), false, 'confirmée ne compte pas encore');
  const avant = await lire(mois);
  c = (await agir(c, 'livrer')).commande;
  const apres = await lire(mois);
  assert.deepEqual([apres.gagne - avant.gagne, apres.poulets - avant.poulets, apres.resteAEncaisser - avant.resteAEncaisser], [17_000, 40, 140_000]);
  assert.equal(apres.parEleveur.reduce((s: number, e: { gagne: number }) => s + e.gagne, 0), apres.gagne);
  // Livrée le 31 janvier à 23 h 30 : elle compte en janvier, même payée plus tard. Le reste à encaisser ne disparaît pas.
  await base.query(`UPDATE commande SET livree_le = '2026-01-31T23:30:00Z' WHERE id = $1`, [c.id]);
  assert.deepEqual([await dedans('2026-01'), await dedans('2026-02'), await dedans(mois)], [true, false, false]);
  assert.equal((await lire(mois)).resteAEncaisser, apres.resteAEncaisser);
  await payer(c, 140_000);
  assert.deepEqual([await dedans('2026-01'), (await lire('2026-01')).gagne, (await lire(mois)).resteAEncaisser], [true, 17_000, avant.resteAEncaisser]);
  assert.equal((await appeler('GET', '/benefices?mois=2026-13')).statusCode, 400);
});

test('une commande ajoutée par Babacar suit les mêmes règles que celle du site', async () => {
  const t = await nouveauType(); await offre(t, 80);
  const s = saisie(t, 50, { lieu: 'Saly, Mbour' });
  const parBabacar = (await demander('POST', '/commandes', s, 201)).commande as CommandeEspace;
  const { origine: _, ...x } = s;
  const duSite = await transaction(base, async (c) => (await lireCommande(c, (await creerCommande(c, { ...x, offreId: null, langue: 'wo' }, 'SITE')).id))!);
  const sans = ({ id: _i, reference: _r, origine: _o, creeLe: _c, ...reste }: CommandeEspace) => reste;
  assert.deepEqual(sans(parBabacar), sans(duSite));
  assert.deepEqual([parBabacar.origine, duSite.origine, parBabacar.region, parBabacar.avance], ['TELEPHONE', 'SITE', 'AUTRE_REGION', 87_500]);
  assert.match(parBabacar.reference, /^VL-\d{4}$/);
  for (const mauvais of [{ telephone: '123' }, { quantite: 0 }, { nom: ' ' }, { typeId: 9999 }, { dateSouhaitee: '2026-02-30' }, { dateSouhaitee: '2020-01-01' }, { origine: 'SITE' }, { intrus: 1 }]) await demander('POST', '/commandes', { ...s, ...mauvais }, 400);
});

test('un même numéro écrit autrement donne un seul client, même en même temps', async () => {
  const t = await nouveauType();
  const formes = ['77 555 44 33', '+221775554433', '00221 77 555 44 33', '77-555-44-33'];
  const r = await Promise.all(formes.map((telephone, i) => commander(t, 1, { telephone, nom: `Nom ${i}` })));
  assert.equal(new Set(r.map((c) => c.clientId)).size, 1);
  assert.equal(new Set(r.map((c) => c.nomClient)).size, 1, 'la fiche garde un seul nom');
  assert.deepEqual(r.map((c) => c.nom), ['Nom 0', 'Nom 1', 'Nom 2', 'Nom 3'], 'chaque commande garde le nom donné');
  const fixe = await commander(t, 1, { telephone: '33 823 45 67' }), etranger = await commander(t, 1, { telephone: '+33 (0)6 12 34 56 78' });
  assert.deepEqual([fixe.telephone, etranger.telephone], ['+221338234567', '+33612345678']);
  assert.equal((await commander(t, 1, { telephone: '0033 6 12 34 56 78' })).clientId, etranger.clientId);
  const clients = (await demander('GET', '/clients')).clients.filter((c: { telephone: string }) => c.telephone === '+221775554433');
  assert.deepEqual(clients.map((c: { commandes: number; poulets: number }) => [c.commandes, c.poulets]), [[4, 4]]);
  assert.equal((await demander('GET', `/commandes?client=${r[0]!.clientId}`)).total, 4);
});

test('« Annuler » un ajout retire la commande et la fiche créée avec elle', async () => {
  const t = await nouveauType(), s = saisie(t, 2);
  const { action, commande } = await demander('POST', '/commandes', s, 201);
  await annuler(action);
  await demander('GET', `/commandes/${commande.id}`, undefined, 404);
  assert.equal((await base.query('SELECT 1 FROM client WHERE id = $1', [commande.clientId])).rowCount, 0);
});

test('aujourd’hui : demandes, livraisons du jour et en retard, sans celles de demain', async () => {
  const t = await nouveauType(); await offre(t, 10);
  const demain = jourDakar(new Date(Date.now() + 86_400_000));
  const nouvelle = await commander(t, 1), jour = (await agir(await commander(t, 1, { dateSouhaitee: jourDakar() }), 'accepter')).commande, plusTard = (await agir(await commander(t, 1, { dateSouhaitee: demain }), 'accepter')).commande;
  const a = await demander('GET', '/aujourdhui'), ids = (l: CommandeEspace[]) => l.map((c) => c.id);
  assert.ok(ids(a.demandes).includes(nouvelle.id) && ids(a.aLivrer).includes(jour.id) && !ids(a.aLivrer).includes(plusTard.id));
  await base.query('UPDATE commande SET date_souhaitee = current_date - 2 WHERE id = $1', [plusTard.id]);
  assert.ok(ids((await demander('GET', '/aujourdhui')).aLivrer).includes(plusTard.id), 'en retard : toujours là');
});

test('recherche : nom sans accent, numéro, référence et zone', async () => {
  const t = await nouveauType();
  const c = await commander(t, 1, { nom: 'Hôtel L’Étoile', telephone: '78 909 80 70', lieu: 'Guédiawaye' });
  const chercher = (q: string) => demander('GET', `/recherche?q=${encodeURIComponent(q)}`);
  for (const q of ['hotel l\'etoile', 'ÉTOILE', '78 909', '+221 78 909 80 70', c.reference.toLowerCase(), 'guediawaye']) assert.ok((await chercher(q)).commandes.some((x: { id: number }) => x.id === c.id), q);
  assert.equal((await chercher('etoile')).clients[0].nom, 'Hôtel L’Étoile');
  assert.equal((await chercher('modou')).eleveurs[0].nom, 'Modou');
  assert.deepEqual(await chercher('%'), { commandes: [], clients: [], eleveurs: [] });
  assert.equal((await appeler('GET', '/recherche?q=')).statusCode, 400);
});

test('après VL-9999 vient VL-10000', async () => {
  const t = await nouveauType(), avant = (await base.query('SELECT last_value FROM commande_reference')).rows[0].last_value;
  await base.query(`SELECT setval('commande_reference', 9998)`);
  assert.deepEqual([(await commander(t, 1)).reference, (await commander(t, 1)).reference, (await commander(t, 1)).reference], ['VL-9999', 'VL-10000', 'VL-10001']);
  await base.query(`SELECT setval('commande_reference', $1)`, [avant]);
});

test('la liste par statut donne les bons nombres', async () => {
  const l = await demander('GET', '/commandes'), n = await demander('GET', '/commandes?statut=ANNULEE');
  assert.equal(l.total, l.commandes.length);
  assert.ok(n.commandes.length === l.comptes.ANNULEE && n.commandes.every((c: CommandeEspace) => c.statut === 'ANNULEE'));
  assert.equal((await appeler('GET', '/commandes?statut=RIEN')).statusCode, 400);
});

test('le site public ne montre aucun client, aucune commande, aucun prix', async () => {
  const r = await app.inject('/api/public/offres');
  assert.doesNotMatch(r.body, /Client Essai|VL-|Modou|Fatou|prix|marge|commande|telephone|\+221/i);
});

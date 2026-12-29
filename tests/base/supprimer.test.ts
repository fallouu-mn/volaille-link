import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { jourDakar } from '../../partage/metier.ts';
import type { AvantSuppression, CommandeEspace, OffrePublique } from '../../partage/modeles.ts';
import { ouvrirEspace } from './espace.ts';

let e: Awaited<ReturnType<typeof ouvrirEspace>>;
before(async () => { e = await ouvrirEspace('supprimer'); });
after(async () => { await e.fermer(); });

const dans = (jours: number): string => jourDakar(new Date(Date.now() + jours * 86_400_000));
const avant = (quoi: string, id: number): Promise<AvantSuppression> => e.demander('GET', `/${quoi}/${id}/suppression`);
const supprimer = (quoi: string, id: number, attendu = 200) => e.demander('POST', `/${quoi}/${id}/supprimer`, undefined, attendu);
const compte = async (table: string, id: number): Promise<number> => (await e.base.query(`SELECT count(*)::int AS n FROM ${table} WHERE id = $1`, [id])).rows[0].n;
const surLeSite = async (id: number): Promise<boolean> => ((await e.app.inject('/api/public/offres')).json() as OffrePublique[]).some((o) => o.id === id);
const dansLaListe = async (quoi: string, id: number): Promise<boolean> => (await e.demander('GET', `/${quoi}`)).some((x: { id: number }) => x.id === id);
const nouvelEleveur = async (nom: string): Promise<number> => (await e.demander('POST', '/eleveurs', { nom, zone: 'Thiès' }, 201)).id;
const livrer = async (c: CommandeEspace): Promise<CommandeEspace> => {
  const a = (await e.agir(c, 'accepter')).commande;
  assert.equal(a.statut, 'CONFIRMEE');
  return (await e.agir(a, 'livrer')).commande;
};

test('un lot jamais commandé est effacé pour de bon, avec ses « Prévenez-moi »', async () => {
  const t = await e.nouveauType(), o = await e.offre(t, 5);
  assert.equal(await surLeSite(o), true);
  await e.demander('POST', `/offres/${o}/stock`, { stock: 0 });
  assert.equal((await e.surLeSite(`/offres/${o}/attentes`, { nom: 'Awa', telephone: e.numero(), langue: 'fr', site: '' })).statusCode, 201);
  const vu = await avant('offres', o);
  assert.equal(vu.possible, true);
  assert.match(vu.phrase, /quitte le site et vos stocks.*effacé pour de bon.*1 client attendait/);
  assert.equal(await compte('offre', o), 1, 'regarder ne change rien');
  await supprimer('offres', o);
  assert.deepEqual([await compte('offre', o), await surLeSite(o), await dansLaListe('offres', o)], [0, false, false]);
  assert.equal((await e.base.query('SELECT 1 FROM attente_retour WHERE offre_id = $1', [o])).rowCount, 0);
  await supprimer('offres', o, 404);
  await e.demander('PATCH', `/offres/${o}`, { visible: true }, 404);
});

test('un lot déjà livré disparaît des listes et du site, mais la commande et les bénéfices ne bougent pas', async () => {
  const t = await e.nouveauType(), o = await e.offre(t, 30), c = await livrer(await e.commander(t, 4));
  const b = await e.demander('GET', '/benefices'), relue = await e.relire(c);
  assert.match((await avant('offres', o)).phrase, /déjà servi à une commande : vos anciennes commandes et vos comptes ne changent pas/);
  await supprimer('offres', o);
  assert.deepEqual([await compte('offre', o), await surLeSite(o), await dansLaListe('offres', o)], [1, false, false]);
  assert.deepEqual(await e.demander('GET', '/benefices'), b);
  assert.deepEqual(await e.relire(c), relue);
  // Plus rien ne peut le reprendre.
  for (const [url, corps] of [['/stock', { stock: 9 }], ['/verifier', undefined]] as const) await e.demander('POST', `/offres/${o}${url}`, corps, 404);
  const autre = await e.commander(t, 2);
  assert.deepEqual(autre.parts, [], 'jamais proposé pour une nouvelle commande');
  await e.changer(autre, { parts: [{ offreId: o, quantite: 2 }] }, 409);
});

test('une commande promise bloque la suppression du lot et de son éleveur ; une fois annulée, c’est possible', async () => {
  const el = await nouvelEleveur('Bloqué'), t = await e.nouveauType(), o = await e.offre(t, 30, { eleveurId: el });
  let c = (await e.agir(await e.commander(t, 4), 'accepter')).commande;
  for (const [quoi, id] of [['offres', o], ['eleveurs', el], ['types', t]] as const) {
    const vu = await avant(quoi, id);
    assert.deepEqual([vu.possible, vu.commandes], [false, [{ id: c.id, reference: c.reference, nom: c.nom }]], quoi);
    assert.match(vu.phrase, /commande en cours\. Livrez-la ou annulez-la d’abord\./);
    await supprimer(quoi, id, 409);
  }
  assert.deepEqual([await surLeSite(o), await e.stock(o)], [true, 26], 'un refus ne change rien');
  c = (await e.agir(c, 'annuler')).commande;
  await supprimer('eleveurs', el);
  assert.deepEqual([await compte('eleveur', el), await compte('offre', o), await dansLaListe('eleveurs', el), await dansLaListe('offres', o), await surLeSite(o)], [1, 1, false, false, false]);
  assert.equal((await e.relire(c)).parts[0]!.nomEleveur, 'Bloqué', 'l’ancienne commande garde son éleveur');
  assert.deepEqual((await e.demander('GET', '/recherche?q=bloqu')).eleveurs, []);
  await e.demander('POST', '/offres', { typeId: t, eleveurId: el, stock: 5, prixEleveur: 3000, prixVente: 3500 }, 400);
  await e.demander('PUT', `/eleveurs/${el}`, { nom: 'x', zone: 'y' }, 404);
});

test('un éleveur jamais commandé part pour de bon avec ses lots ; sans lot aussi', async () => {
  const el = await nouvelEleveur('Neuf'), seul = await nouvelEleveur('Seul'), t = await e.nouveauType();
  const o = [await e.offre(t, 30, { eleveurId: el }), await e.offre(t, 15, { eleveurId: el, disponibleLe: dans(4) })];
  assert.match((await avant('eleveurs', el)).phrase, /^Ses 2 lots \(45 poulets\) quittent aussi le site et vos stocks\. Il n’a jamais servi/);
  await supprimer('eleveurs', el);
  assert.deepEqual([await compte('eleveur', el), await compte('offre', o[0]!), await compte('offre', o[1]!)], [0, 0, 0]);
  await supprimer('eleveurs', seul);
  assert.equal(await compte('eleveur', seul), 0);
});

test('une demande pas encore acceptée ne bloque pas : elle est à répartir de nouveau', async () => {
  const el = await nouvelEleveur('Demandé'), t = await e.nouveauType(), o = await e.offre(t, 30, { eleveurId: el }), c = await e.commander(t, 4);
  assert.equal(c.parts.length, 1);
  assert.match((await avant('eleveurs', el)).phrase, /1 demande pas encore acceptée sera à répartir de nouveau/);
  await supprimer('eleveurs', el);
  const apres = await e.relire(c);
  assert.deepEqual([apres.parts, apres.statut, apres.version > c.version], [[], 'NOUVELLE', true]);
  await e.agir(apres, 'accepter', {}, 409);
  const neuf = await e.offre(t, 10);
  assert.deepEqual((await e.agir(apres, 'repartir')).commande.parts.map((p) => p.offreId), [neuf]);
  assert.notEqual(o, neuf);
});

test('un arrivage : une réservation bloque, une simple demande non', async () => {
  const t = await e.nouveauType(), o = await e.offre(t, 60, { disponibleLe: dans(5) });
  const envoyee = (await e.surLeSite('/commandes', e.envoi(o, 6))).json().reference;
  const lire = async () => (await e.demander('GET', '/commandes')).commandes.find((x: CommandeEspace) => x.reference === envoyee) as CommandeEspace;
  let c = await lire();
  c = (await e.agir(c, 'accepter')).commande;
  assert.equal(c.statut, 'RESERVEE');
  const vu = await avant('offres', o);
  assert.deepEqual([vu.possible, /^Cet arrivage/.test(vu.phrase)], [false, true]);
  await supprimer('offres', o, 409);
  c = (await e.agir(c, 'rouvrir')).commande;
  await supprimer('offres', o);
  assert.deepEqual([await surLeSite(o), (await e.relire(c)).arrivageLe, (await e.demander('GET', `/commandes/${c.id}`)).arrivage], [false, null, null]);
  await e.demander('GET', `/offres/${o}/reservations`, undefined, 404);
});

test('un type de poulet : effacé, ou retiré s’il a servi. Recréé avec le même nom, il revient', async () => {
  const neuf = await e.nouveauType();
  await supprimer('types', neuf);
  assert.equal(await compte('type_poulet', neuf), 0);
  const { id } = await e.demander('POST', '/types', { nomFr: 'Brahma' }, 201), o = await e.offre(id, 20), c = await livrer(await e.commander(id, 2));
  await supprimer('types', id);
  assert.deepEqual([await compte('type_poulet', id), await dansLaListe('types', id), await surLeSite(o)], [1, false, false]);
  assert.equal(((await e.app.inject('/api/public/accueil')).json().types as { id: number }[]).some((t) => t.id === id), false);
  assert.equal((await e.relire(c)).nomType, 'Brahma');
  await e.demander('POST', '/commandes', e.saisie(id, 2), 400);
  assert.equal((await e.demander('POST', '/types', { nomFr: 'brahma' })).id, id);
  assert.deepEqual([await dansLaListe('types', id), await surLeSite(o)], [true, false], 'ses anciens lots restent supprimés');
});

test('une demande sans argent se supprime à chaque étape, et le stock revient', async () => {
  const t = await e.nouveauType(), o = await e.offre(t, 100);
  const nouvelle = await e.commander(t, 4);
  assert.match((await avant('commandes', nouvelle.id)).phrase, /Aucun argent n’est noté.*sa fiche de client est effacée aussi/);
  await supprimer('commandes', nouvelle.id);
  assert.deepEqual([await compte('commande', nouvelle.id), await compte('client', nouvelle.clientId), await e.stock(o)], [0, 0, 100]);
  // Confirmée : ses poulets reviennent, avec leur ligne.
  const confirmee = (await e.agir(await e.commander(t, 6), 'accepter')).commande;
  assert.equal(await e.stock(o), 94);
  assert.match((await avant('commandes', confirmee.id)).phrase, /6 poulets reviennent dans vos stocks/);
  await supprimer('commandes', confirmee.id);
  assert.deepEqual([await e.stock(o), await e.mouvements(o)], [100, [[100, 'CREATION'], [-6, 'COMMANDE'], [6, 'ANNULATION']]]);
  // Avance attendue, puis annulée. Un client qui a une autre commande garde sa fiche.
  const telephone = e.numero(), garde = await e.commander(t, 1, { telephone });
  const attend = (await e.agir(await e.commander(t, 60, { telephone }), 'accepter')).commande, annulee = (await e.agir(attend, 'annuler')).commande;
  assert.doesNotMatch((await avant('commandes', annulee.id)).phrase, /fiche de client/);
  await supprimer('commandes', annulee.id);
  assert.equal((await e.relire(garde)).statut, 'NOUVELLE');
  await e.demander('GET', `/commandes/${annulee.id}`, undefined, 404);
});

test('avec de l’argent noté, même barré, ou une fois livrée, une commande ne se supprime pas', async () => {
  const t = await e.nouveauType();
  await e.offre(t, 200);
  let c = (await e.agir(await e.commander(t, 60), 'accepter')).commande;
  c = (await e.payer(c, 1000)).commande;
  assert.match((await avant('commandes', c.id)).phrase, /annulez-la, elle restera dans votre historique/);
  await supprimer('commandes', c.id, 409);
  c = (await e.agir(c, `sommes/${c.sommes[0]!.id}/barrer`, { raison: 'Erreur' })).commande;
  await supprimer('commandes', c.id, 409);
  const livree = await livrer(await e.commander(t, 3));
  assert.match((await avant('commandes', livree.id)).phrase, /elle compte dans vos bénéfices/);
  await supprimer('commandes', livree.id, 409);
  assert.deepEqual([(await e.relire(c)).sommes.length, (await e.relire(livree)).statut], [1, 'LIVREE']);
});

test('un client sans commande est effacé en entier, avec commande il reste « Client effacé » dans les comptes', async () => {
  const t = await e.nouveauType();
  await e.offre(t, 50);
  const { rows } = await e.base.query(`INSERT INTO client (nom, telephone, genre) VALUES ('Sans commande', '+221775550001', 'PARTICULIER') RETURNING id`);
  await e.demander('POST', `/clients/${rows[0].id}/effacer`, { avisASupprimer: [] });
  assert.equal(await compte('client', rows[0].id), 0);
  let c = await livrer(await e.commander(t, 2));
  await e.demander('POST', `/clients/${c.clientId}/effacer`, { avisASupprimer: [] }, 409);
  c = (await e.payer(c, c.reste)).commande;
  await e.demander('POST', `/clients/${c.clientId}/effacer`, { avisASupprimer: [] });
  assert.deepEqual([(await e.relire(c)).nom, (await e.relire(c)).marge], ['Client effacé', c.marge]);
});

test('sans la session de Babacar, rien ne se regarde ni ne se supprime', async () => {
  for (const quoi of ['offres', 'eleveurs', 'types', 'commandes']) {
    assert.equal((await e.app.inject(`/api/espace/${quoi}/1/suppression`)).statusCode, 401);
    assert.equal((await e.app.inject({ method: 'POST', url: `/api/espace/${quoi}/1/supprimer`, headers: { origin: 'http://localhost:5173' } })).statusCode, 401);
  }
});

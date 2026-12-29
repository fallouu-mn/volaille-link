import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { FastifyInstance } from 'fastify';
import { creerApp } from '../../serveur/app.ts';
import { migrer, transaction, type Base } from '../../serveur/base.ts';
import { baseDeTest } from './preparer.ts';

let base: Base;
let app: FastifyInstance;
before(async () => {
  base = await baseDeTest('socle');
  app = await creerApp(base);
  await base.query(`INSERT INTO eleveur (nom, telephone, adresse, zone, notes) VALUES ('ELEVEUR-SECRET', '+221771112233', 'ADRESSE-SECRETE', 'Keur Massar', 'NOTE-SECRETE')`);
  await base.query(`INSERT INTO offre (type_id, eleveur_id, poids, stock, stock_reference, prix_eleveur, prix_vente, ne_vers, sexe, note) VALUES (1, 1, '1,5 kg', 50, 50, 987651, 987652, current_date - 50, 'COQ', 'NOTE-SECRETE-DU-LOT')`);
});
after(async () => { await app?.close(); await base?.end(); });

test('la santé répond', async () => assert.deepEqual((await app.inject('/api/public/sante')).json(), { ok: true }));

test('aucune réponse publique ne contient un prix ou un éleveur', async () => {
  for (const url of ['/api/public/offres', '/api/public/offres/1']) {
    const r = await app.inject(url);
    assert.equal(r.statusCode, 200, url);
    assert.match(r.body, /Keur Massar/);
    assert.doesNotMatch(r.body, /SECRET|771112233|98765|prix|marge|eleveur/i, url);
  }
});

/** Les seuls champs que le site peut recevoir. Un champ de plus fait échouer le test, même avec un nom inoffensif. */
const PERMIS = {
  offre: ['ageSemaines', 'disponibleLe', 'id', 'nomFr', 'nomWo', 'photoIllustration', 'photoUrl', 'poids', 'sexe', 'stock', 'stockReference', 'stockVerifieLe', 'typeId', 'zone'],
  accueil: ['avis', 'disponibles', 'experience', 'fete', 'heureDebut', 'heureFin', 'moyensPaiement', 'photoLivraisonUrl', 'photoTravailUrl', 'photoUrl', 'seuilAvance', 'types', 'visageUrl', 'vocalTexteFr', 'vocalTexteWo', 'vocalUrl', 'whatsapp'], type: ['descriptionFr', 'descriptionWo', 'id', 'nomFr', 'nomWo', 'photoUrl', 'rare'],
  fete: ['code', 'confirmee', 'jour', 'nomFr', 'nomWo', 'texteFr', 'texteWo'], avis: ['genre', 'id', 'nom', 'texte', 'zone'], commande: ['lienWhatsApp', 'message', 'reference'], attente: ['enregistree'],
};
const champs = (x: object): string[] => Object.keys(x).sort();

test('chaque réponse publique ne contient que les champs permis, envois compris', async () => {
  const secret = /SECRET|771112233|98765|marge/i;
  await transaction(base, async (c) => {
    await c.query(`INSERT INTO client (nom, telephone, genre) VALUES ('CLIENT-SECRET', '+221771112233', 'HOTEL')`);
    await c.query(`INSERT INTO commande (reference, client_id, quantite, lieu, region) VALUES ('ESSAI', (SELECT id FROM client WHERE nom = 'CLIENT-SECRET'), 5, 'LIEU-SECRET', 'DAKAR')`);
    await c.query(`INSERT INTO avis (commande_id, texte, accord, accord_le, publie) SELECT id, 'Très bons poulets.', true, now(), true FROM commande WHERE reference = 'ESSAI'`);
    await c.query(`UPDATE fete SET active = true, jour = current_date + 1 WHERE code = 'KORITE'`);
    await c.query(`INSERT INTO offre (type_id, eleveur_id, stock, stock_reference, prix_eleveur, prix_vente) VALUES (2, 1, 0, 50, 987651, 987652)`);
  });
  const lire = async (url: string) => { const r = await app.inject(url); assert.equal(r.statusCode, 200, url); assert.doesNotMatch(r.body, secret, url); return r.json(); };
  const envoyer = async (url: string, payload: object) => { const r = await app.inject({ method: 'POST', url, payload, headers: { origin: 'http://localhost:5173' } }); assert.equal(r.statusCode, 201, r.body); assert.doesNotMatch(r.body, secret, url); return r.json(); };

  const accueil = await lire('/api/public/accueil');
  assert.deepEqual([champs(accueil), champs(accueil.fete), accueil.avis.map(champs)], [PERMIS.accueil, PERMIS.fete, [PERMIS.avis]]);
  for (const x of accueil.types) assert.deepEqual(champs(x), PERMIS.type);
  const offres = await lire('/api/public/offres');
  assert.equal(offres.length, 2);
  for (const o of [...offres, await lire('/api/public/offres/1')]) assert.deepEqual(champs(o), PERMIS.offre);
  const epuisee = offres.find((o: { stock: number }) => !o.stock).id;
  const client = { nom: 'Awa', telephone: '77 000 00 01', langue: 'fr', site: '' };
  assert.deepEqual(champs(await envoyer('/api/public/commandes', { ...client, offreId: 1, typeId: null, quantite: 3, pretACuire: true, occasion: null, genre: 'PARTICULIER', lieu: 'Yoff', dateSouhaitee: null, cle: '00000000-0000-4000-8000-000000000001' })), PERMIS.commande);
  assert.deepEqual(champs(await envoyer(`/api/public/offres/${epuisee}/attentes`, client)), PERMIS.attente);

  await transaction(base, async (c) => {
    await c.query('DELETE FROM avis'); await c.query('DELETE FROM commande_part'); await c.query('DELETE FROM commande'); await c.query('DELETE FROM attente_retour'); await c.query('DELETE FROM client');
    await c.query('DELETE FROM offre WHERE id <> 1'); await c.query(`ALTER SEQUENCE commande_reference RESTART`); await c.query('ALTER TABLE client ALTER id RESTART'); await c.query('ALTER TABLE commande ALTER id RESTART');
  });
});

test('une offre inconnue ou incorrecte ne montre rien de technique', async () => {
  assert.equal((await app.inject('/api/public/offres/999')).statusCode, 404);
  const r = await app.inject('/api/public/offres/abc');
  assert.equal(r.statusCode, 400);
  assert.deepEqual(Object.keys(r.json()), ['message']);
});

test('tout le reste est fermé sans connexion', async () => {
  for (const url of ['/api/espace/offres', '/api/espace/reglages', '/api/moi', '/api/nimporte']) assert.equal((await app.inject(url)).statusCode, 401, url);
});

test('les migrations ne passent qu’une fois', async () => assert.deepEqual(await migrer(base), []));

test('quatre commandes de 30 en même temps sur un stock de 50 : une seule passe', async () => {
  const essais = await Promise.all(Array.from({ length: 4 }, () => transaction(base, async (c) =>
    (await c.query('UPDATE offre SET stock = stock - 30 WHERE id = 1 AND stock >= 30')).rowCount)));
  assert.deepEqual(essais.sort(), [0, 0, 0, 1]);
  assert.equal((await base.query('SELECT stock FROM offre WHERE id = 1')).rows[0].stock, 20);
});

test('la base refuse les erreurs graves', async () => {
  await assert.rejects(base.query('UPDATE offre SET stock = -1'));
  await base.query(`INSERT INTO client (nom, telephone, genre) VALUES ('A', '+221770000000', 'HOTEL')`);
  const { rows } = await base.query(`INSERT INTO commande (client_id, quantite, lieu, region) VALUES (1, 50, 'Yoff', 'DAKAR') RETURNING reference`);
  assert.equal(rows[0].reference, 'VL-0001');
  await assert.rejects(base.query('UPDATE commande SET livraison_client = 500'), /gratuite_a_dakar/);
  await assert.rejects(base.query(`UPDATE commande SET statut = 'CONFIRMEE'`), /prix_fixe/);
  await assert.rejects(base.query(`INSERT INTO avis (commande_id, texte, publie) VALUES (1, 'a', true)`), /avec_accord/);
});

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { after, before, test } from 'node:test';
import type { FastifyInstance } from 'fastify';
import type { CommandeEspace, OffreEspace } from '../../partage/modeles.ts';
import { creerApp } from '../../serveur/app.ts';
import type { Base } from '../../serveur/base.ts';
import { ajouterExemples, enleverExemples } from '../../serveur/exemples.ts';
import { baseDeTest } from './preparer.ts';

let base: Base;
let app: FastifyInstance;
const demander = async (method: 'GET' | 'POST', url: string, payload?: object, attendu = 200) => {
  const r = await app.inject({ method, url: `/api/espace${url}`, cookies: { vl_session: 'jeton' }, headers: { origin: 'http://localhost:5173' }, ...(payload && { payload }) });
  assert.equal(r.statusCode, attendu, `${method} ${url} ${r.body}`);
  return r.json();
};
/** Tout le contenu des tables de travail, pour comparer avant et après. */
const TABLES = ['eleveur', 'offre', 'client', 'commande', 'commande_part', 'encaissement', 'reglement_client', 'mouvement_stock', 'type_poulet', 'reglage'];
const tout = async (): Promise<Record<string, unknown>> => Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, (await base.query(`SELECT to_jsonb(x) AS l FROM ${t} x ORDER BY to_jsonb(x)::text`)).rows.map((r) => r.l)])));
const commande = (typeId: number, quantite: number, telephone: string) => demander('POST', '/commandes', { typeId, quantite, pretACuire: true, nom: 'Vrai Client', telephone, genre: 'HOTEL', lieu: 'Yoff', dateSouhaitee: null, origine: 'VISITE' }, 201);

before(async () => {
  base = await baseDeTest('exemples');
  app = await creerApp(base);
  await base.query(`INSERT INTO administrateur (telephone, mot_de_passe) VALUES ('+221770001122', 'x')`);
  await base.query('INSERT INTO session (empreinte, administrateur_id) VALUES ($1, 1)', [createHash('sha256').update('jeton').digest('hex')]);
});
after(async () => { await app?.close(); await base?.end(); });

test('les exemples s’enlèvent sans toucher aux vraies données', async () => {
  const eleveurId = (await demander('POST', '/eleveurs', { nom: 'Vrai Éleveur', zone: 'Yoff' }, 201)).id;
  const offreId = (await demander('POST', '/offres', { typeId: 1, eleveurId, stock: 200, prixEleveur: 2000, prixVente: 2500 }, 201)).offre.id;
  const { commande: c } = await commande(1, 60, '77 000 00 21'); // le même numéro qu'un client d'exemple
  const accepte = (await demander('POST', `/commandes/${c.id}/accepter`, { version: c.version })).commande;
  await demander('POST', `/commandes/${c.id}/encaisser`, { version: accepte.version, montant: accepte.avance, moyen: 'WAVE' });
  const avant = await tout();

  assert.deepEqual(await ajouterExemples(base), { eleveurs: 6, offres: 8, commandes: 12 });
  await assert.rejects(ajouterExemples(base), /déjà là/);
  const l = (await demander('GET', '/commandes')).commandes as CommandeEspace[];
  assert.deepEqual([l.filter((x) => x.exemple).length, l.filter((x) => x.exemple).every((x) => x.reference.startsWith('EX-'))], [12, true]);
  assert.equal(new Set(l.map((x) => x.statut)).size, 7, 'un exemple de chaque statut');
  assert.equal((await demander('GET', '/aujourdhui')).aRegler.length, 1);

  // Jamais sur le site, même visibles et disponibles.
  const publiques = (await app.inject('/api/public/offres')).json() as { id: number }[];
  assert.deepEqual(publiques.map((o) => o.id), [offreId]);

  // Une vraie commande ne prend pas un stock d'exemple, même si c'est le seul du type.
  const exemple = ((await demander('GET', '/offres')) as OffreEspace[]).find((o) => o.exemple && o.typeId === 2 && !o.disponibleLe)!;
  const { commande: vraie } = await commande(2, 5, '77 000 00 22'); // la fiche d'exemple devient vraie
  assert.deepEqual([c.reference, vraie.reference], ['VL-0001', 'VL-0002'], 'les exemples n’utilisent aucun vrai numéro');
  assert.deepEqual([vraie.parts, vraie.nomClient], [[], 'Vrai Client']);
  assert.equal((await app.inject({ method: 'PATCH', url: `/api/espace/commandes/${vraie.id}`, cookies: { vl_session: 'jeton' }, headers: { origin: 'http://localhost:5173' }, payload: { parts: [{ offreId: exemple.id, quantite: 5 }] } })).statusCode, 409);
  // « Répartir pour moi » préfère un vrai stock d'un autre type à un stock d'exemple du bon type.
  const repartie = await demander('POST', `/commandes/${vraie.id}/repartir`, { version: vraie.version });
  assert.deepEqual(repartie.commande.parts.map((p: { offreId: number }) => p.offreId), [offreId]);
  await demander('POST', `/actions/${repartie.action}/annuler`);
  await demander('POST', `/commandes/${vraie.id}/annuler`, { version: vraie.version + 2 });

  await enleverExemples(base);
  const apres = await tout() as Record<string, { id?: number; nom?: string }[]>;
  assert.deepEqual([apres.commande!.length, apres.client!.length], [2, 2]);
  assert.ok(apres.client!.every((x) => x.nom === 'Vrai Client'));
  await base.query('DELETE FROM commande WHERE id = $1', [vraie.id]);
  await base.query('DELETE FROM client WHERE telephone = $1', ['+221770000022']);
  assert.deepEqual(await tout(), avant, 'tout est exactement comme avant');
  assert.deepEqual(await enleverExemples(base), { eleveurs: 0, offres: 0, commandes: 0, clients: 0 });
});

test('« npm run demo » refuse de tourner en ligne', () => {
  for (const enLigne of [{ NODE_ENV: 'production' }, { RENDER: 'true' }, { PROXYS: '1' }]) {
    // Une fausse adresse : si le refus manquait, l'essai échouerait sans toucher à aucune base.
    const r = spawnSync(process.execPath, ['serveur/demo.ts'], { env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, DATABASE_URL: 'postgresql://x@127.0.0.1:9/x', ...enLigne } as unknown as NodeJS.ProcessEnv, encoding: 'utf8' });
    assert.deepEqual([r.status, /jamais en ligne/.test(r.stderr)], [1, true], r.stderr);
  }
});

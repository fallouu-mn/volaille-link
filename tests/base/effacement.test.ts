import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { after, test } from 'node:test';
import type { CommandeEspace } from '../../partage/modeles.ts';
import { effacerClient, preparerEffacement } from '../../serveur/effacement.ts';
import { ouvrirEspace } from './espace.ts';

const { base, app, changer, demander, nouveauType, offre, commander, agir, payer, relire, stock, annuler, surLeSite, envoi, numero, fermer } = await ouvrirEspace('effacement');
after(fermer);

/** Vrai si un texte se trouve quelque part dans la base, dans n'importe quelle table. */
const partout = async (texte: string): Promise<string[]> => {
  const tables = (await base.query<{ t: string }>(`SELECT table_name AS t FROM information_schema.tables WHERE table_schema = current_schema() AND table_type = 'BASE TABLE'`)).rows.map((r) => r.t);
  const trouve = await Promise.all(tables.map(async (t) => ((await base.query(`SELECT 1 FROM ${t} x WHERE strpos(to_jsonb(x)::text, $1) > 0 LIMIT 1`, [texte])).rowCount ? [t] : [])));
  return trouve.flat();
};
const terminer = async (c: CommandeEspace): Promise<CommandeEspace> => {
  c = (await agir(c, 'accepter')).commande;
  c = (await payer(c, c.reste)).commande;
  return (await agir(c, 'livrer')).commande;
};

test('le nom, le numéro et le lieu disparaissent partout ; quantités, montants et stock restent', async () => {
  const t = await nouveauType(), o = await offre(t, 100), vide = await offre(t, 1), telephone = '77 555 44 33';
  await demander('POST', `/offres/${vide}/stock`, { stock: 0 });
  const ref = (await surLeSite('/commandes', envoi(o, 20, { telephone, nom: 'NOM-A-EFFACER', lieu: 'LIEU-A-EFFACER, Dakar', occasion: 'MARIAGE' }))).json().reference;
  assert.equal((await surLeSite(`/offres/${vide}/attentes`, { nom: 'AUTRE-NOM', telephone: '+221775554433', langue: 'fr', site: '' })).statusCode, 201);
  const temoin = await commander(t, 3, { nom: 'Témoin', lieu: 'Yoff' });
  let c = (await demander('GET', '/commandes')).commandes.find((x: CommandeEspace) => x.reference === ref) as CommandeEspace;
  c = await terminer(c);
  const benefices = await demander('GET', '/benefices'), avantStock = await stock(o);

  const vu = await preparerEffacement(base, '77.555.44.33');
  assert.deepEqual([vu.numero, vu.commandes, vu.attentes, vu.empechements, [...vu.noms].sort(), vu.lieux], ['+221775554433', [ref], 1, [], ['AUTRE-NOM', 'NOM-A-EFFACER'], ['LIEU-A-EFFACER, Dakar']]);
  assert.ok((await partout('775554433')).length >= 3, 'préparer ne change rien');
  await effacerClient(base, telephone);

  for (const texte of ['NOM-A-EFFACER', 'AUTRE-NOM', 'LIEU-A-EFFACER', '775554433']) assert.deepEqual(await partout(texte), [], texte);
  const apres = await relire(c);
  assert.deepEqual([apres.nom, apres.telephone, apres.lieu, c.occasion, apres.occasion, apres.statut], ['Client effacé', null, 'Lieu effacé', 'MARIAGE', null, 'TERMINEE']);
  for (const k of ['quantite', 'total', 'marge', 'recu', 'reste', 'region', 'prixVente', 'livreeLe'] as const) assert.deepEqual(apres[k], c[k], k);
  const b = await demander('GET', '/benefices');
  assert.deepEqual([b.gagne, b.poulets, await stock(o)], [benefices.gagne, benefices.poulets, avantStock]);
  assert.deepEqual([(await relire(temoin)).nom, (await relire(temoin)).lieu], ['Témoin', 'Yoff'], 'les autres clients ne bougent pas');
  await assert.rejects(effacerClient(base, telephone), /Aucun client/);

  // Le même numéro peut revenir : c'est un nouveau client.
  assert.equal((await surLeSite('/commandes', envoi(o, 1, { telephone, nom: 'De retour' }))).statusCode, 201);
  assert.equal((await relire(c)).nom, 'Client effacé');
  // Le client effacé quitte la liste et la recherche ; il est seulement compté.
  const liste = await demander('GET', '/clients');
  assert.deepEqual([liste.clients.map((x: { nom: string }) => x.nom).sort(), liste.effaces], [['De retour', 'Témoin'], 1]);
  assert.deepEqual((await demander('GET', '/recherche?q=effac')).clients, []);
});

test('le bouton de la fiche : mêmes règles, et le nom disparaît aussi des avis', async () => {
  const t = await nouveauType(), nom = 'NOM-AVIS-SECRET';
  await offre(t, 50);
  const ouverte = await commander(t, 5, { nom, telephone: '77 123 45 67' });
  const { id } = (await demander('GET', '/clients')).clients.find((x: { nom: string }) => x.nom === nom);
  const avant = await demander('GET', `/clients/${id}/effacement`);
  assert.deepEqual([avant.noms, avant.empechements.length], [[nom], 1]);
  await demander('POST', `/clients/${id}/effacer`, { avisASupprimer: [] }, 409);
  assert.ok((await partout(nom)).length, 'refusé : rien ne change');
  const c = await terminer(await changer(ouverte, { prixVente: 3500 }));
  const avis = { genre: 'PARTICULIER', zone: 'Pikine', nom, accord: true, accordNom: true };
  await demander('POST', '/avis', { ...avis, commandeId: c.id, texte: 'Merci beaucoup.' }, 201);
  await demander('POST', '/avis', { ...avis, commandeId: null, texte: 'Un homonyme.' }, 201);
  const vu = await demander('GET', `/clients/${id}/effacement`);
  assert.deepEqual([vu.avis.map((x: { texte: string; memeNom: boolean }) => [x.texte, x.memeNom]), vu.empechements], [[['Merci beaucoup.', false], ['Un homonyme.', true]], []]);
  await demander('POST', `/clients/${id}/effacer`, { avisASupprimer: [] });
  const publics = (await app.inject('/api/public/accueil')).json().avis;
  assert.deepEqual(publics.map((x: { texte: string; nom: string | null }) => [x.texte, x.nom]), [['Un homonyme.', nom], ['Merci beaucoup.', null]], 'ses mots restent, sans son nom ; l’autre avis n’est pas à lui');
  await base.query('DELETE FROM avis WHERE commande_id IS NULL');
  assert.deepEqual(await partout(nom), []);
  await demander('POST', `/clients/${id}/effacer`, { avisASupprimer: [] }, 409);
  await demander('GET', '/clients/999999/effacement', undefined, 404);
  assert.equal((await app.inject({ method: 'POST', url: `/api/espace/clients/${id}/effacer`, payload: { avisASupprimer: [] }, headers: { origin: 'http://localhost:5173' } })).statusCode, 401);
});

test('« Supprimer aussi son avis » : seulement ceux choisis, et seulement les siens', async () => {
  const t = await nouveauType(), nom = 'NOM-AVIS-A-SUPPRIMER';
  await offre(t, 50);
  const c = await terminer(await changer(await commander(t, 5, { nom }), { prixVente: 3500 })), autre = await terminer(await changer(await commander(t, 5, { nom: 'Autre' }), { prixVente: 3500 }));
  const avis = { genre: 'PARTICULIER', zone: 'Pikine', nom: null, accord: true, accordNom: false };
  await demander('POST', '/avis', { ...avis, commandeId: c.id, texte: 'A SUPPRIMER.' }, 201);
  await demander('POST', '/avis', { ...avis, commandeId: autre.id, texte: 'A GARDER.' }, 201);
  const vu = await demander('GET', `/clients/${c.clientId}/effacement`), [autreAvis] = (await demander('GET', `/clients/${autre.clientId}/effacement`)).avis;
  assert.deepEqual(vu.avis.map((x: { texte: string }) => x.texte), ['A SUPPRIMER.']);
  await demander('POST', `/clients/${c.clientId}/effacer`, { avisASupprimer: [autreAvis.id] }, 409);
  assert.ok((await partout(nom)).length, 'refusé : rien ne change');
  await demander('POST', `/clients/${c.clientId}/effacer`, { avisASupprimer: [vu.avis[0].id] });
  assert.deepEqual([await partout('A SUPPRIMER.'), await partout(nom), await partout('A GARDER.')], [[], [], ['avis']]);
});

test('« Annuler » ne peut pas ramener un nom effacé', async () => {
  const c = await commander(await nouveauType(), 2, { telephone: '76 900 00 01', nom: 'REVENANT' });
  const { action } = await agir(c, 'annuler');
  await effacerClient(base, '76 900 00 01');
  await annuler(action, 409);
  assert.deepEqual(await partout('REVENANT'), []);
});

test('refusé avec une commande en cours ou de l’argent à régler', async () => {
  const t = await nouveauType(); await offre(t, 500);
  const refuse = async (telephone: string, phrase: RegExp) => {
    await assert.rejects(effacerClient(base, telephone), phrase);
    assert.equal((await preparerEffacement(base, telephone)).empechements.length, 1);
  };
  const tel = numero();
  let c = await commander(t, 60, { telephone: tel });
  await refuse(tel, /Nouvelle/);
  c = (await agir(c, 'accepter')).commande;
  await refuse(tel, /Avance attendue/);
  c = (await payer(c, c.avance)).commande;
  await refuse(tel, /Confirmée/);

  const autre = numero(), d = (await agir(await commander(t, 10, { telephone: autre }), 'accepter')).commande;
  await agir(d, 'livrer');
  await refuse(autre, /Livrée/);

  c = (await agir(c, 'annuler')).commande;
  await refuse(tel, /105 000 F à régler avec le client/);
  await agir(c, 'regler');
  await effacerClient(base, tel);
  assert.equal((await relire(c)).recu, 105_000, 'la somme reste dans l’historique');
});

test('un « Prévenez-moi » sans commande s’efface aussi, et un numéro faux est refusé', async () => {
  const o = await offre(await nouveauType(), 1), telephone = numero();
  await demander('POST', `/offres/${o}/stock`, { stock: 0 });
  await surLeSite(`/offres/${o}/attentes`, { nom: 'SEULEMENT-ATTENTE', telephone, langue: 'fr', site: '' });
  await effacerClient(base, telephone);
  assert.deepEqual(await partout('SEULEMENT-ATTENTE'), []);
  await assert.rejects(effacerClient(base, '12'), /ne va pas/);
});

test('« npm run effacer-client » montre, demande EFFACER, et ne change rien sans ce mot', async () => {
  const telephone = numero(), c = await commander(await nouveauType(), 2, { telephone, nom: 'Client Commande' });
  const options = base.options as { connectionString?: string };
  const lancer = (reponses: string[]) => new Promise<{ code: number | null; ecran: string }>((ok) => {
    const p = spawn(process.execPath, ['--no-warnings', 'serveur/effacer-client.ts'], { env: { ...process.env, DATABASE_URL: options.connectionString } });
    let ecran = '';
    for (const flux of [p.stdout, p.stderr]) flux.on('data', (m) => { ecran += m; });
    p.on('close', (code) => ok({ code, ecran }));
    p.stdin.end(`${reponses.join('\n')}\n`);
  });
  const encours = await lancer([telephone, 'EFFACER']);
  assert.deepEqual([encours.code, /Impossible/.test(encours.ecran), (await relire(c)).nom], [1, true, 'Client Commande']);
  const annulee = (await agir(c, 'annuler')).commande;
  const non = await lancer([telephone, 'oui']);
  assert.match(non.ecran, /Client Commande[\s\S]*Almadies[\s\S]*Abandon, rien n’a changé/);
  assert.equal((await relire(annulee)).nom, 'Client Commande');
  const oui = await lancer([telephone, 'EFFACER']);
  assert.deepEqual([oui.code, /C’est effacé/.test(oui.ecran), (await relire(annulee)).nom], [0, true, 'Client effacé']);
});

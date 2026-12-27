import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, test } from 'node:test';
import { jourDakar } from '../../partage/metier.ts';
import type { Accueil, CommandeCreee, CommandeEspace, OffreEspace } from '../../partage/modeles.ts';
import { ouvrirEspace } from './espace.ts';

const { base, app, appeler, demander, nouveauType, offre, agir, changer, stock, surLeSite, envoi, numero, fermer } = await ouvrirEspace('public');
after(fermer);
const dans = (jours: number): string => jourDakar(new Date(Date.now() + jours * 86_400_000));
const accueil = async (): Promise<Accueil> => (await app.inject('/api/public/accueil')).json();
const passer = async (e: ReturnType<typeof envoi>, attendu = 201): Promise<CommandeCreee> => { const r = await surLeSite('/commandes', e); assert.equal(r.statusCode, attendu, r.body); return r.json(); };
const trouver = async (reference: string): Promise<CommandeEspace> => (await demander('GET', '/commandes')).commandes.find((c: CommandeEspace) => c.reference === reference);
const oublier = () => base.query('DELETE FROM envoi_public');

test('une commande du site apparaît chez Babacar, avec le message prêt, et ne retire rien du stock', async () => {
  const t = await nouveauType(), o = await offre(t, 100);
  const r = await passer(envoi(o, 50, { telephone: '33 823 45 67', dateSouhaitee: dans(3) }));
  const c = await trouver(r.reference);
  assert.deepEqual([c.origine, c.statut, c.quantite, c.telephone, c.nom, c.region, c.prixVente, c.parts.map((p) => [p.offreId, p.quantite])], ['SITE', 'NOUVELLE', 50, '+221338234567', 'Restaurant Essai', 'DAKAR', 3500, [[o, 50]]]);
  assert.equal(await stock(o), 100);
  assert.match(r.message, new RegExp(`Commande : ${r.reference}\\n.*50 × Type`));
  assert.match(r.message, /Restaurant Essai \(restaurant\)[\s\S]*gratuite[\s\S]*moitié du prix/);
  assert.equal(r.lienWhatsApp, `https://wa.me/221774836390?text=${encodeURIComponent(r.message)}`);
  assert.doesNotMatch(r.message, /3 ?500|3 ?000|Modou/);
});

test('numéros : mobile, fixe et étranger acceptés, les autres refusés sans rien enregistrer', async () => {
  const o = await offre(await nouveauType(), 100);
  for (const [saisi, garde] of [['77-483-63-91', '+221774836391'], ['+33 (0)6 12 34 56 78', '+33612345678'], ['00 221 33 800 11 22', '+221338001122']] as const)
    assert.equal((await trouver((await passer(envoi(o, 1, { telephone: saisi }))).reference)).telephone, garde);
  const avant = (await base.query('SELECT count(*) AS n FROM commande')).rows[0].n;
  for (const telephone of ['0612345678', 'abc', '']) await passer(envoi(o, 1, { telephone }), 400);
  assert.equal((await base.query('SELECT count(*) AS n FROM commande')).rows[0].n, avant);
});

test('le même envoi reçu deux fois, même en même temps, ne crée qu’une commande', async () => {
  const o = await offre(await nouveauType(), 100), e = envoi(o, 4);
  const l = await Promise.all([passer(e), passer(e), passer(e)]);
  assert.equal(new Set(l.map((r) => r.reference)).size, 1);
  assert.deepEqual(l[1], l[0]);
  assert.equal((await base.query('SELECT count(*) AS n FROM commande WHERE cle_envoi = $1', [e.cle])).rows[0].n, 1);
  assert.notEqual((await passer({ ...e, cle: randomUUID() })).reference, l[0]!.reference, 'un nouvel envoi est une nouvelle commande');
});

test('grande quantité : sans offre, plus que tout le stock, et en wolof', async () => {
  const r = await passer(envoi(null, 5000, { langue: 'wo', lieu: 'Thiès', pretACuire: false }));
  const c = await trouver(r.reference);
  assert.deepEqual([c.typeId, c.parts, c.region], [null, [], 'AUTRE_REGION']);
  assert.match(r.message, /5000 ginaar, buy dund[\s\S]*dañuy fay/);
});

test('un arrivage réservé ne prend rien dans le stock du jour, et Babacar voit combien sont demandés', async () => {
  const t = await nouveauType(), present = await offre(t, 500), arrivage = await offre(t, 400, { disponibleLe: dans(10), prixVente: 3900 });
  const demandes = async (): Promise<number> => ((await demander('GET', '/offres')) as OffreEspace[]).find((o) => o.id === arrivage)!.demandes;
  assert.equal(await demandes(), 0);
  const r = await passer(envoi(arrivage, 120));
  assert.match(r.message, new RegExp(`Arrivage du : ${dans(10).split('-').reverse().join('/')}`));
  let c = await trouver(r.reference);
  assert.deepEqual([c.parts, c.prixVente, c.arrivageLe, await demandes()], [[], 3900, dans(10), 120]);
  c = await changer(c, { quantite: 150 });
  assert.deepEqual([c.parts, await demandes()], [[], 150], 'changer le nombre ne prend toujours rien aujourd’hui');
  c = await changer(c, { parts: [{ offreId: present, quantite: 50 }] });
  assert.equal(await demandes(), 100, 'les poulets trouvés ailleurs ne sont plus attendus');
  await passer(envoi(arrivage, 350));
  assert.equal(await demandes(), 450, 'plus que l’arrivage : Babacar doit le voir');
  await agir(c, 'annuler');
  assert.equal(await demandes(), 350);
  await demander('POST', `/offres/${arrivage}/arriver`, { stock: 380 });
  assert.equal(await demandes(), 0, 'arrivé : c’est maintenant un stock ordinaire');
});

test('une offre cachée, passée ou inconnue ne se commande pas', async () => {
  const t = await nouveauType(), cachee = await offre(t, 10), passee = await offre(t, 10, { disponibleLe: dans(2) });
  await demander('PATCH', `/offres/${cachee}`, { visible: false });
  await base.query('UPDATE offre SET disponible_le = $2 WHERE id = $1', [passee, dans(-1)]);
  for (const id of [cachee, passee, 999_999]) await passer(envoi(id, 1), 404);
});

test('une demande mal remplie est refusée : piège à robots, date passée, champ en trop', async () => {
  const o = await offre(await nouveauType(), 10), e = envoi(o, 1);
  for (const faux of [{ site: 'http://robot' }, { dateSouhaitee: dans(-1) }, { dateSouhaitee: '2027-02-31' }, { quantite: 0 }, { nom: '  ' }, { lieu: '' }, { langue: 'en' }, { cle: 'x' }, { prixVente: 1 }]) await passer({ ...e, ...faux } as typeof e, 400);
  assert.equal((await app.inject({ method: 'POST', url: '/api/public/commandes', payload: e, headers: { origin: 'https://pirate.example' } })).statusCode, 403);
});

test('« Prévenez-moi » : une demande par numéro, seulement si l’offre est épuisée', async () => {
  const o = await offre(await nouveauType(), 5), tel = numero(), demande = { nom: 'Awa', telephone: tel, langue: 'wo', site: '' };
  assert.equal((await surLeSite(`/offres/${o}/attentes`, demande)).statusCode, 409);
  await demander('POST', `/offres/${o}/stock`, { stock: 0 });
  for (const nom of ['Awa', 'Awa S.']) assert.equal((await surLeSite(`/offres/${o}/attentes`, { ...demande, nom })).statusCode, 201);
  assert.deepEqual((await base.query('SELECT nom, langue, prevenu_le FROM attente_retour WHERE offre_id = $1', [o])).rows, [{ nom: 'Awa S.', langue: 'wo', prevenu_le: null }]);
  assert.equal((await surLeSite('/offres/999999/attentes', demande)).statusCode, 404);
});

test('limite : 5 envois par heure et par numéro, commandes et « Prévenez-moi » ensemble', async () => {
  await oublier();
  const o = await offre(await nouveauType(), 100), vide = await offre(await nouveauType(), 1), telephone = numero();
  await demander('POST', `/offres/${vide}/stock`, { stock: 0 });
  for (let i = 0; i < 4; i++) await passer(envoi(o, 1, { telephone }));
  await passer(envoi(o, 0, { telephone }), 400);
  const attente = { nom: 'A', telephone, langue: 'fr', site: '' };
  assert.equal((await surLeSite(`/offres/${vide}/attentes`, attente)).statusCode, 201, 'un envoi refusé ne compte pas');
  assert.equal((await surLeSite('/commandes', envoi(o, 1, { telephone: `+221 ${telephone}` }), '41.82.9.9')).statusCode, 429, 'même numéro, écrit autrement, depuis un autre téléphone');
  assert.equal((await surLeSite(`/offres/${vide}/attentes`, attente)).statusCode, 429);
  await passer(envoi(o, 1));
  await base.query(`UPDATE envoi_public SET debut = now() - interval '61 minutes'`);
  await passer(envoi(o, 1, { telephone }));
  assert.equal((await base.query(`SELECT count(*) AS n FROM envoi_public WHERE debut < now() - interval '1 hour'`)).rows[0].n, 0, 'les anciens numéros ne sont pas gardés');
});

test('limite : 30 envois par heure et par adresse, même tous ensemble', async () => {
  await oublier();
  const o = await offre(await nouveauType(), 100);
  const codes = (await Promise.all(Array.from({ length: 33 }, () => surLeSite('/commandes', envoi(o, 1), '41.82.7.7')))).map((r) => r.statusCode);
  assert.deepEqual([codes.filter((c) => c === 201).length, codes.filter((c) => c === 429).length], [30, 3]);
  assert.equal((await surLeSite('/commandes', envoi(o, 1), '41.82.7.8')).statusCode, 201, 'un autre téléphone passe');
});

test('l’accueil suit les réglages : heures, seuil, moyens, numéro, fête, avis', async () => {
  const depart = await accueil();
  assert.deepEqual([depart.heureDebut, depart.heureFin, depart.seuilAvance, depart.whatsapp, depart.fete, depart.vocalUrl, depart.photoUrl, depart.avis], [8, 20, 50, '+221774836390', null, null, null, []]);
  const o = await offre(await nouveauType(), 70);
  await offre(await nouveauType(), 900, { disponibleLe: dans(5) });
  assert.equal((await accueil()).disponibles, depart.disponibles + 70, 'un arrivage ne compte pas');

  await base.query(`UPDATE reglage SET heure_debut = 9, heure_fin = 18, seuil_avance = 80, moyens_paiement = 'WAVE,ESPECES', whatsapp = '+221770009999'`);
  const a = await accueil();
  assert.deepEqual([a.heureDebut, a.heureFin, a.seuilAvance, a.moyensPaiement, a.whatsapp], [9, 18, 80, ['WAVE', 'ESPECES'], '+221770009999']);
  const r = await passer(envoi(o, 60));
  assert.match(r.lienWhatsApp, /^https:\/\/wa\.me\/221770009999\?/);
  assert.doesNotMatch(r.message, /moitié/, '60 poulets, sous le nouveau seuil de 80');

  const fete = async (debut: string, fin: string) => { await base.query(`UPDATE reglage SET fete_titre_fr = 'Korité', fete_debut = $1, fete_fin = $2`, [debut, fin]); return (await accueil()).fete?.titreFr ?? null; };
  assert.deepEqual([await fete(dans(-3), dans(-1)), await fete(dans(1), dans(4)), await fete(dans(0), dans(0))], [null, null, 'Korité'], 'elle s’arrête toute seule');

  const id = (await trouver(r.reference)).id;
  await base.query(`INSERT INTO avis (commande_id, texte, accord, publie) VALUES ($1, 'Secret', true, false), ($1, 'Très bien', true, true)`, [id]);
  assert.deepEqual((await accueil()).avis.map((x) => [x.texte, x.genre]), [['Très bien', 'RESTAURANT']]);
});

test('les fichiers du site ne comptent pas dans la limite générale, l’API oui', async () => {
  const reste = async (url: string) => (await app.inject({ url, remoteAddress: '41.82.5.5' })).headers['x-ratelimit-remaining'];
  assert.deepEqual([await reste('/logo.svg'), await reste('/offre/12'), await reste('/images/vivant.webp')], [undefined, undefined, undefined]);
  const a = Number(await reste('/api/public/offres')), b = Number(await reste('/%61pi/public/offres'));
  assert.deepEqual([a, b], [599, 598], 'une adresse déguisée compte aussi');
  assert.equal((await appeler('GET', '/offres')).statusCode, 200);
});

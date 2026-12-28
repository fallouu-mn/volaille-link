import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { jourDakar } from '../../partage/metier.ts';
import type { Accueil, CommandeCreee, CommandeEspace } from '../../partage/modeles.ts';
import { ouvrirEspace } from './espace.ts';

const { base, app, appeler, demander, nouveauType, offre, surLeSite, envoi, numero, fermer } = await ouvrirEspace('limites');
after(fermer);
const dans = (jours: number): string => jourDakar(new Date(Date.now() + jours * 86_400_000));
const accueil = async (): Promise<Accueil> => (await app.inject('/api/public/accueil')).json();
const passer = async (e: ReturnType<typeof envoi>, attendu = 201): Promise<CommandeCreee> => { const r = await surLeSite('/commandes', e); assert.equal(r.statusCode, attendu, r.body); return r.json(); };
const trouver = async (reference: string): Promise<CommandeEspace> => (await demander('GET', '/commandes')).commandes.find((c: CommandeEspace) => c.reference === reference);
const oublier = () => base.query('DELETE FROM envoi_public');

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
  assert.deepEqual([depart.heureDebut, depart.heureFin, depart.seuilAvance, depart.whatsapp, depart.fete, depart.vocalUrl, depart.photoUrl, depart.avis], [8, 24, 50, '+221774836390', null, null, null, []]);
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
  await base.query(`INSERT INTO avis (commande_id, texte, accord, accord_le, publie) VALUES ($1, 'Secret', true, now(), false), ($1, 'Très bien', true, now(), true)`, [id]);
  assert.deepEqual((await accueil()).avis.map((x) => [x.texte, x.genre]), [['Très bien', 'RESTAURANT']]);
});

test('les fichiers du site ne comptent pas dans la limite générale, l’API oui', async () => {
  const reste = async (url: string) => (await app.inject({ url, remoteAddress: '41.82.5.5' })).headers['x-ratelimit-remaining'];
  assert.deepEqual([await reste('/logo.svg'), await reste('/offre/12'), await reste('/images/vivant.webp')], [undefined, undefined, undefined]);
  const a = Number(await reste('/api/public/offres')), b = Number(await reste('/%61pi/public/offres'));
  assert.deepEqual([a, b], [599, 598], 'une adresse déguisée compte aussi');
  assert.equal((await appeler('GET', '/offres')).statusCode, 200);
});

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import sharp from 'sharp';
import { DEFAUT } from '../../partage/babacar.ts';
import { jourDakar } from '../../partage/metier.ts';
import type { Accueil, SurBabacar } from '../../partage/modeles.ts';
import { faireLeMenage } from '../../serveur/fichiers.ts';
import { fauxCloudinary } from '../faux-cloudinary.ts';
import { ouvrirEspace } from './espace.ts';

let e: Awaited<ReturnType<typeof ouvrirEspace>>, nuage: Awaited<ReturnType<typeof fauxCloudinary>>;
before(async () => { nuage = await fauxCloudinary(); e = await ouvrirEspace('babacar', nuage.compte); });
after(async () => { await e?.fermer(); nuage?.fermer(); });

const lire = (): Promise<SurBabacar> => e.demander('GET', '/babacar');
const changer = (c: object, attendu = 200) => e.demander('PATCH', '/babacar', c, attendu);
const accueil = async (): Promise<Accueil> => (await e.app.inject('/api/public/accueil')).json();
const poster = async (url: string, type: string, payload: Buffer, attendu = 201) => {
  const r = await e.app.inject({ method: 'POST', url: `/api/espace${url}`, cookies: { vl_session: 'jeton' }, headers: { origin: 'http://localhost:5173', 'content-type': type }, payload });
  assert.equal(r.statusCode, attendu, r.body);
  return r.json();
};
const GPS = { IFD0: { Copyright: 'ELEVEUR-SECRET' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '14/1 45/1 30/1', GPSLongitudeRef: 'W', GPSLongitude: '17/1 20/1 10/1' } };
const prise = (background = '#0b4a32') => sharp({ create: { width: 80, height: 100, channels: 3, background } }).withExif(GPS).jpeg().toBuffer();
const photo = async (): Promise<string> => (await poster('/photos', 'image/jpeg', await prise())).photoUrl;
const vocal = async (): Promise<string> => (await poster('/vocal', 'application/octet-stream', Buffer.from('OggS un vocal WhatsApp'))).vocalUrl;
const cle = (url: string): string => url.replace(/^.*nuage\/(image|video)\/upload\/v1\/(.*)\.\w+$/, '$1/$2');
const la = (url: string): boolean => nuage.gardes.has(cle(url));
/** Le temps passe : « Annuler » n'est plus possible, et les fichiers sont là depuis `heures`. */
const plusTard = async (heures = 0) => { await e.base.query(`UPDATE action_annulable SET faite_le = faite_le - interval '5 minutes'`); await e.base.query(`UPDATE fichier SET envoye_le = envoye_le - $1 * interval '1 hour'`, [heures]); };
const menage = () => faireLeMenage(e.base, nuage.compte);

/** Babacar sur le site : [photo, visage, vocal, texte français, texte wolof]. */
const montre = async () => { const a = await accueil(); return [a.photoUrl, a.visageUrl, a.vocalUrl, a.vocalTexteFr, a.vocalTexteWo]; };
const LIVRE = [DEFAUT.photoUrl, DEFAUT.visageUrl, DEFAUT.vocalUrl, DEFAUT.vocalTexteFr, null];

test('au départ : la photo et le vocal livrés avec le site, et rien d’autre n’est inventé', async () => {
  assert.deepEqual(await montre(), LIVRE);
  const { photoUrl, vocal, ...reste } = await lire();
  assert.deepEqual([photoUrl, vocal], [DEFAUT.photoUrl, { url: DEFAUT.vocalUrl, texteFr: DEFAUT.vocalTexteFr, texteWo: '' }], 'Babacar voit dans Réglages ce qui est sur le site');
  assert.deepEqual(reste, { photoTravailUrl: null, photoLivraisonUrl: null, depuis: null });
  const a = await accueil();
  assert.deepEqual([a.photoTravailUrl, a.photoLivraisonUrl, a.experience], [null, null, null]);
});

test('sa photo et son vocal remplacent ceux du site ; « Retirer » enlève aussi ceux du site ; « Annuler » les remet', async () => {
  const sienne = await photo(), sien = await vocal(), textes = { texteFr: 'Bonjour.', texteWo: 'Salaam.' };
  // Il ajoute les siens.
  const a = await changer({ photoUrl: sienne }), b = await changer({ vocal: { url: sien, ...textes } });
  assert.deepEqual(await montre(), [sienne, sienne, sien, 'Bonjour.', 'Salaam.'], 'plus rien de ce qui était livré avec le site');
  await e.annuler(b.action); await e.annuler(a.action);
  assert.deepEqual(await montre(), LIVRE, 'annulé : ceux du site reviennent');
  // Il retire ceux du site, sans avoir rien ajouté.
  const c = await changer({ photoUrl: null }), d = await changer({ vocal: null });
  assert.deepEqual(await montre(), Array(5).fill(null));
  assert.deepEqual([(await lire()).photoUrl, (await lire()).vocal], [null, null]);
  await e.annuler(d.action); await e.annuler(c.action);
  assert.deepEqual(await montre(), LIVRE);
  // Il ajoute les siens, puis les retire : ceux du site ne reviennent pas tout seuls.
  await changer({ photoUrl: sienne }); await changer({ vocal: { url: sien, ...textes } });
  await changer({ photoUrl: null }); await changer({ vocal: null });
  assert.deepEqual(await montre(), Array(5).fill(null), 'retiré veut dire retiré');
  // Après avoir retiré, il peut toujours en ajouter.
  await changer({ photoUrl: sienne });
  assert.equal((await accueil()).photoUrl, sienne);
  // Un vieux « Annuler » ne remet pas la photo du site par-dessus un choix plus récent.
  await e.base.query('UPDATE reglage SET babacar_photo_url = NULL, babacar_photo_retiree = false, vocal_url = NULL, vocal_texte_fr = NULL, vocal_texte_wo = NULL, vocal_retire = false');
  const vieux = await changer({ photoUrl: null }); await changer({ photoUrl: sienne });
  await e.annuler(vieux.action, 409);
  assert.equal((await accueil()).photoUrl, sienne);
  await changer({ photoUrl: null });
});

test('le vocal du site : Babacar peut écrire ses mots en wolof sans changer le son', async () => {
  const mots = { url: DEFAUT.vocalUrl, texteFr: DEFAUT.vocalTexteFr, texteWo: 'Ses mots.' };
  await changer({ vocal: mots });
  assert.deepEqual((await montre()).slice(2), [DEFAUT.vocalUrl, DEFAUT.vocalTexteFr, 'Ses mots.']);
  await changer({ photoUrl: DEFAUT.vocalUrl }, 400);
  await changer({ vocal: null });
  assert.deepEqual((await montre()).slice(2), [null, null, null]);
});

test('la même photo, pour un poulet ou pour Babacar, arrive chez Cloudinary sans position ni donnée cachée', async () => {
  const avant = await prise();
  assert.match(avant.toString('latin1'), /ELEVEUR-SECRET/);
  const url = await photo(), envoyee = nuage.recus.at(-1)!.fichier!;
  assert.doesNotMatch(envoyee.toString('latin1'), /SECRET|Exif/);
  const m = await sharp(envoyee).metadata();
  assert.deepEqual([m.format, m.exif, m.xmp, m.iptc, m.icc], ['jpeg', undefined, undefined, undefined, undefined]);
  const o = await e.offre(await e.nouveauType(), 5, { photoUrl: url });
  assert.equal((await e.app.inject(`/api/public/offres/${o}`)).json().photoUrl, url);
});

test('une photo remplacée se voit tout de suite, « Annuler » la remet, puis l’ancienne part de Cloudinary', async () => {
  for (const place of ['photoUrl', 'photoTravailUrl', 'photoLivraisonUrl'] as const) {
    const [un, deux] = [await photo(), await photo()];
    await changer({ [place]: un });
    const { action } = await changer({ [place]: deux });
    assert.equal((await accueil())[place], deux);
    await menage();
    assert.ok(la(un), 'tant que « Annuler » est possible, l’ancienne reste');
    await e.annuler(action);
    assert.equal((await accueil())[place], un);
    await plusTard(); await menage();
    assert.deepEqual([la(un), la(deux)], [true, false], 'celle qui ne sert plus est partie');
    await changer({ [place]: null });
    assert.equal((await accueil())[place], null);
    await plusTard(); await menage();
    assert.equal(la(un), false, 'une photo retirée est supprimée aussi');
    assert.match((await changer({ [place]: un }, 409)).message, /Choisissez-le de nouveau/);
  }
});

test('la photo d’un poulet remplacée est supprimée, celle d’une offre qui la garde ne l’est pas', async () => {
  const type = await e.nouveauType(), [un, deux, garde] = [await photo(), await photo(), await photo()];
  const o = await e.offre(type, 5, { photoUrl: un });
  await e.offre(type, 5, { photoUrl: garde });
  await e.demander('PATCH', `/offres/${o}`, { photoUrl: deux });
  await plusTard(24); await menage();
  assert.deepEqual([la(un), la(deux), la(garde)], [false, true, true]);
});

test('choisie mais jamais publiée : supprimée après deux heures. Cloudinary en panne : réessayé plus tard', async () => {
  const url = await photo();
  await menage();
  assert.ok(la(url), 'Babacar est peut-être encore en train de choisir');
  await plusTard(3);
  nuage.reglage.panne = true;
  const rate = await menage();
  nuage.reglage.panne = false;
  assert.ok(la(url) && rate.restes > 0);
  assert.equal((await menage()).restes, 0);
  assert.equal(la(url), false);
  const { champs, chemin } = nuage.recus.at(-1)!;
  assert.equal(chemin, '/v1_1/nuage/image/destroy');
  assert.deepEqual([champs.invalidate, champs.public_id], ['true', cle(url).replace('image/', '')]);
  assert.ok(!JSON.stringify(champs).includes('TRES-SECRET'));
});

test('vocal : converti en MP3, publié avec son texte dans les deux langues, une minute au maximum', async () => {
  const un = await vocal(), textes = { texteFr: ' Bonjour. ', texteWo: 'Salaam.' };
  assert.deepEqual([nuage.recus.at(-1)!.chemin, nuage.recus.at(-1)!.champs.format], ['/v1_1/nuage/video/upload', 'mp3']);
  for (const v of [{ url: un }, { url: un, texteFr: 'Bonjour' }, { url: un, texteFr: 'Bonjour', texteWo: '  ' }, { url: un, ...textes, texteFr: 'a'.repeat(601) }]) await changer({ vocal: v }, 400);
  await changer({ vocal: { url: un, ...textes } });
  let a = await accueil();
  assert.deepEqual([a.vocalUrl, a.vocalTexteFr, a.vocalTexteWo], [un, 'Bonjour.', 'Salaam.']);

  const deux = await vocal(), { action } = await changer({ vocal: { url: deux, texteFr: 'Deux', texteWo: 'Ñaar' } });
  await e.annuler(action);
  a = await accueil();
  assert.deepEqual([a.vocalUrl, a.vocalTexteFr], [un, 'Bonjour.'], 'le son et son texte reviennent ensemble');
  const encore = await changer({ vocal: { url: un, texteFr: 'Bonjour à tous.', texteWo: 'Salaam.' } }), retire = await changer({ vocal: null });
  await e.annuler(encore.action, 409);
  await e.annuler(retire.action);
  assert.equal((await accueil()).vocalTexteFr, 'Bonjour à tous.');
  await plusTard(); await changer({ vocal: null }); await plusTard(3); await menage();
  assert.deepEqual([la(un), la(deux), (await accueil()).vocalTexteFr], [false, false, null]);

  for (const [duree, phrase] of [[61.2, /61 secondes/], [0.4, /trop court/], [undefined, /pas pu être préparé/]] as const) {
    nuage.reglage.duree = duree;
    assert.match((await poster('/vocal', 'application/octet-stream', Buffer.from('OggS'), duree === undefined ? 503 : 400)).message, phrase);
  }
  nuage.reglage.duree = 60.9;
  await vocal();
  nuage.reglage.duree = 20;
  await plusTard(3); await menage();
  assert.deepEqual([...nuage.gardes.keys()].filter((k) => k.startsWith('video/')), [], 'aucun message refusé ne reste chez Cloudinary');
  await poster('/vocal', 'application/octet-stream', Buffer.from('un texte'), 400);
});

test('une adresse d’ailleurs, une photo à la place du son ou un champ inconnu sont refusés', async () => {
  const image = await photo(), son = await vocal(), textes = { texteFr: 'a', texteWo: 'b' };
  for (const c of [{ photoUrl: 'https://pirate.example/a.jpg' }, { photoUrl: son }, { vocal: { url: image, ...textes } }, { photoUrl: image.replace('nuage', 'autre') }, { nom: 'x' }, {}]) await changer(c, 400);
  await changer({ photoUrl: image.replace(/[0-9a-f]{24}/, 'f'.repeat(24)) }, 409);
  assert.equal((await lire()).photoUrl, null);
});

test('l’année des débuts : le site compte seul, et sans elle il ne reçoit rien', async () => {
  const an = Number(jourDakar().slice(0, 4)), { action } = await changer({ depuis: an - 7 });
  assert.deepEqual([(await accueil()).experience, (await lire()).depuis], [7, an - 7]);
  assert.ok(!JSON.stringify(await accueil()).includes('depuis'));
  await e.annuler(action);
  assert.equal((await accueil()).experience, null);
  for (const depuis of [an, an + 1, 1900, 2020.5, '2020']) await changer({ depuis }, 400);
});

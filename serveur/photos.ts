import { createHash, randomBytes } from 'node:crypto';
import type { FastifyPluginAsync } from 'fastify';
import sharp from 'sharp';
import type { Base } from './base.ts';
import { Refus } from './refus.ts';
import { creerFile, Occupe } from './secret.ts';

export interface Cloudinary { nuage: string; cle: string; secret: string; api: string }
/** Pour Cloudinary, un son est une « video ». */
export type GenreFichier = 'image' | 'video';
export const DOSSIER = 'volaille-link';
export const POIDS_MAX = 8 * 1024 * 1024;

/** Lit CLOUDINARY_URL (cloudinary://clé:secret@nuage). Vide ou mal écrite : pas de photos, mais le serveur démarre. */
export function lireCloudinary(valeur: string | undefined): Cloudinary | null {
  const m = /^cloudinary:\/\/(\d+):([\w-]+)@([\w-]+)\/?$/.exec(valeur?.trim() ?? '');
  return m ? { cle: m[1]!, secret: m[2]!, nuage: m[3]!, api: 'https://api.cloudinary.com' } : null;
}

export const duDossier = (c: Cloudinary | null, url: string, genre: GenreFichier): boolean =>
  c !== null && new RegExp(`^https://res\\.cloudinary\\.com/${c.nuage}/${genre}/upload/(v\\d+/)?${DOSSIER}/[\\w-]+\\.${genre === 'image' ? 'jpg' : 'mp3'}$`).test(url);
export const photoDuDossier = (c: Cloudinary | null, url: string): boolean => duDossier(c, url, 'image');

// Une photo à la fois : une grande image ouverte occupe plus de 100 Mo.
sharp.cache(false);
sharp.concurrency(1);
const file = creerFile(1, 4);
const PAS_UNE_PHOTO = 'Cette image ne s’ouvre pas. Essayez une photo JPEG, PNG ou WebP.';

/** Le vrai format, lu dans les premiers octets : ni le nom du fichier ni ce que dit le navigateur ne comptent. */
const format = (o: Buffer): string | null =>
  o.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ? 'jpeg'
    : o.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'png'
      : o.toString('latin1', 0, 4) === 'RIFF' && o.toString('latin1', 8, 12) === 'WEBP' ? 'webp' : null;

/** Contrôle la photo, la remet à l'endroit, la réduit et la réécrit. Le nouveau fichier n'a plus ni position GPS ni autre information cachée. */
export async function preparerPhoto(octets: Buffer): Promise<Buffer> {
  if (octets.length > POIDS_MAX) throw new Refus(413, 'Cette photo est trop lourde : 8 Mo au maximum.');
  const attendu = format(octets);
  if (!attendu) throw new Refus(400, PAS_UNE_PHOTO);
  return file(async () => {
    try {
      const image = sharp(octets, { limitInputPixels: 50_000_000 });
      if ((await image.metadata()).format !== attendu) throw new Error('format');
      // Sans keepMetadata, sharp n'écrit aucune métadonnée.
      return await image.autoOrient().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true }).flatten({ background: '#ffffff' }).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
    } catch { throw new Refus(400, PAS_UNE_PHOTO); }
  });
}

/** Une demande signée : le secret ne quitte jamais le serveur. `null` : panne ou refus, sans détail. */
async function demander(c: Cloudinary, genre: GenreFichier, quoi: 'upload' | 'destroy', champs: Record<string, string>, fichier?: Blob, patience = 30_000): Promise<Record<string, unknown> | null> {
  const tous: Record<string, string> = { ...champs, timestamp: String(Math.floor(Date.now() / 1000)) };
  const signature = createHash('sha1').update(Object.keys(tous).sort().map((k) => `${k}=${tous[k]}`).join('&') + c.secret).digest('hex');
  const corps = new FormData();
  for (const [k, v] of Object.entries({ ...tous, api_key: c.cle, signature })) corps.set(k, v);
  if (fichier) corps.set('file', fichier, genre === 'image' ? 'photo.jpg' : 'vocal');
  try {
    const r = await fetch(`${c.api}/v1_1/${c.nuage}/${genre}/${quoi}`, { method: 'POST', body: corps, signal: AbortSignal.timeout(patience) });
    return r.ok ? ((await r.json()) as Record<string, unknown>) : null;
  } catch { return null; }
}

export const nouveauNom = (): string => randomBytes(12).toString('hex');
/** asset_folder range le fichier dans la médiathèque, et public_id met le même dossier dans son adresse. */
export const envoyer = (c: Cloudinary, genre: GenreFichier, nom: string, octets: Buffer, type: string, plus: Record<string, string> = {}, patience?: number) =>
  demander(c, genre, 'upload', { asset_folder: DOSSIER, public_id: `${DOSSIER}/${nom}`, ...plus }, new Blob([new Uint8Array(octets)], { type }), patience);

/** Renvoie l'adresse publique de la photo. */
export async function envoyerPhoto(c: Cloudinary, photo: Buffer, nom = nouveauNom()): Promise<string> {
  const url = (await envoyer(c, 'image', nom, photo, 'image/jpeg'))?.secure_url;
  if (typeof url !== 'string' || !photoDuDossier(c, url)) throw new Refus(503, 'La photo n’est pas partie. Réessayez dans un moment.');
  return url;
}

/** Vrai si le fichier n'est plus chez Cloudinary, qu'il vienne d'être supprimé ou qu'il n'y ait jamais été. */
export async function supprimerFichier(c: Cloudinary, genre: GenreFichier, nom: string): Promise<boolean> {
  // invalidate : les copies gardées ailleurs par Cloudinary partent aussi.
  const resultat = (await demander(c, genre, 'destroy', { public_id: `${DOSSIER}/${nom}`, invalidate: 'true' }))?.result;
  return resultat === 'ok' || resultat === 'not found';
}

export const routesPhotos: FastifyPluginAsync<{ base: Base; cloudinary: Cloudinary | null }> = async (app, { base, cloudinary }) => {
  app.get('/photos', async () => ({ disponibles: cloudinary !== null }));

  // La photo arrive telle quelle, sans formulaire autour. La même porte pour les poulets et pour Babacar : aucune photo n'évite le nettoyage.
  app.addContentTypeParser(['image/jpeg', 'image/png', 'image/webp'], { parseAs: 'buffer' }, (_req, corps, fini) => { fini(null, corps); });
  app.post<{ Body: Buffer }>('/photos', { bodyLimit: POIDS_MAX, onRequest: async () => { if (!cloudinary) throw new Refus(503, 'Les photos seront bientôt disponibles.'); } }, async (req, rep) => {
    if (!Buffer.isBuffer(req.body)) throw new Refus(400, PAS_UNE_PHOTO);
    try {
      const photo = await preparerPhoto(req.body), nom = nouveauNom();
      await base.query(`INSERT INTO fichier (nom, genre) VALUES ($1, 'image')`, [nom]);
      return rep.code(201).send({ photoUrl: await envoyerPhoto(cloudinary!, photo, nom) });
    } catch (e) {
      if (e instanceof Occupe) throw new Refus(503, 'Plusieurs photos partent déjà. Réessayez dans un moment.');
      throw e;
    }
  });
};

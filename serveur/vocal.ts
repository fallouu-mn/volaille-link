import type { FastifyPluginAsync } from 'fastify';
import type { Base } from './base.ts';
import { duDossier, envoyer, nouveauNom, POIDS_MAX, type Cloudinary } from './photos.ts';
import { Refus } from './refus.ts';

/** Une minute, comme l'affiche un téléphone : 1:00 passe, 1:01 non. */
export const DUREE_MAX = 60;
const PAS_UN_SON = 'Ce fichier n’est pas un message vocal que nous savons lire. Essayez un vocal WhatsApp ou un enregistrement du téléphone.';

/** Les blocs d'un fichier MP4 ou M4A entre deux positions : [type, place du type, début du contenu, fin]. */
function* blocs(o: Buffer, debut: number, fin: number): Generator<[type: string, ou: number, contenu: number, fin: number]> {
  for (let i = debut; i + 8 <= fin;) {
    const court = o.readUInt32BE(i), long = court === 1 && i + 16 <= fin;
    const taille = long ? Number(o.readBigUInt64BE(i + 8)) : court === 0 ? fin - i : court, tete = long ? 16 : 8;
    if (taille < tete || i + taille > fin) return;
    yield [o.toString('latin1', i + 4, i + 8), i + 4, i + tete, i + taille];
    i += taille;
  }
}
/** Un iPhone nomme ses enregistrements d'après le lieu, et peut y écrire la position. Ces blocs sont vidés sur place : rien d'autre ne bouge dans le fichier. */
function viderBlocs(o: Buffer, debut = 0, fin = o.length): void {
  for (const [type, ou, contenu, bout] of blocs(o, debut, fin)) {
    if (['udta', 'meta', 'uuid'].includes(type)) { o.write('free', ou, 'latin1'); o.fill(0, contenu, bout); } else if (['moov', 'trak', 'mdia'].includes(type)) viderBlocs(o, contenu, bout);
  }
}
/** Les étiquettes d'un MP3 ou d'un AAC (titre, lieu, image) sont devant ou tout au bout. */
function sansEtiquettes(o: Buffer): Buffer {
  let r = o;
  while (r.length > 10 && r.toString('latin1', 0, 3) === 'ID3') r = r.subarray(10 + ((r[6]! & 127) << 21 | (r[7]! & 127) << 14 | (r[8]! & 127) << 7 | (r[9]! & 127)) + (r[5]! & 16 ? 10 : 0));
  return r.length > 128 && r.toString('latin1', r.length - 128, r.length - 125) === 'TAG' ? r.subarray(0, -128) : r;
}

/** Reconnaît le son par ses premiers octets, et enlève les informations cachées. WhatsApp : Ogg. iPhone : M4A. Android : M4A, 3GP, AMR, MP3 ou AAC. */
export function preparerVocal(octets: Buffer): Buffer {
  if (octets.length > POIDS_MAX) throw new Refus(413, 'Ce message est trop lourd : 8 Mo au maximum.');
  const debut = octets.toString('latin1', 0, 12);
  if (debut.startsWith('OggS') || debut.startsWith('#!AMR')) return octets;
  if (debut.slice(4, 8) === 'ftyp') { const o = Buffer.from(octets); viderBlocs(o); return o; }
  const o = sansEtiquettes(octets);
  if (o.length > 4 && o[0] === 0xff && (o[1]! & 0xe0) === 0xe0) return o;
  throw new Refus(400, PAS_UN_SON);
}

export const routesVocal: FastifyPluginAsync<{ base: Base; cloudinary: Cloudinary | null }> = async (app, { base, cloudinary }) => {
  app.addContentTypeParser('application/octet-stream', { parseAs: 'buffer' }, (_req, corps, fini) => { fini(null, corps); });
  // Cloudinary convertit en MP3 avant de garder le fichier : tous les téléphones le lisent. Babacar écoute ensuite ce MP3, pas son fichier de départ.
  app.post<{ Body: Buffer }>('/vocal', { bodyLimit: POIDS_MAX, onRequest: async () => { if (!cloudinary) throw new Refus(503, 'Le message vocal sera bientôt disponible.'); } }, async (req, rep) => {
    if (!Buffer.isBuffer(req.body)) throw new Refus(400, PAS_UN_SON);
    const son = preparerVocal(req.body), nom = nouveauNom();
    await base.query(`INSERT INTO fichier (nom, genre) VALUES ($1, 'video')`, [nom]);
    const r = await envoyer(cloudinary!, 'video', nom, son, 'application/octet-stream', { format: 'mp3' }, 60_000);
    const refuser = async (code: number, phrase: string): Promise<never> => {
      await base.query('UPDATE fichier SET condamne_le = now() WHERE nom = $1', [nom]);
      throw new Refus(code, phrase);
    };
    if (!r || typeof r.secure_url !== 'string' || !duDossier(cloudinary, r.secure_url, 'video') || typeof r.duration !== 'number') return refuser(503, 'Le message n’a pas pu être préparé. Réessayez dans un moment, ou avec un autre enregistrement.');
    if (r.duration < 1) return refuser(400, 'Ce message est vide ou trop court.');
    if (Math.floor(r.duration) > DUREE_MAX) return refuser(400, `Ce message dure ${Math.floor(r.duration)} secondes. Une minute au maximum.`);
    return rep.code(201).send({ vocalUrl: r.secure_url, duree: Math.floor(r.duration) });
  });
};

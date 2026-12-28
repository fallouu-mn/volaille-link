import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Cloudinary } from '../serveur/photos.ts';

export interface Recu { chemin: string; champs: Record<string, string>; fichier: Buffer | null }
/** Un faux Cloudinary sur ce PC : il garde ce qu'il reçoit et le supprime sur demande. Il ne convertit PAS le son : seul le vrai service peut le prouver. */
export async function fauxCloudinary() {
  const recus: Recu[] = [], gardes = new Map<string, Buffer>(), reglage = { duree: 20 as number | undefined, panne: false };
  const s = createServer((req, res) => void (async () => {
    const morceaux: Buffer[] = [];
    for await (const m of req) morceaux.push(m as Buffer);
    const f = await new Response(new Uint8Array(Buffer.concat(morceaux)), { headers: { 'content-type': req.headers['content-type']! } }).formData(), envoye = f.get('file');
    const champs = Object.fromEntries([...f].filter(([, v]) => typeof v === 'string')) as Record<string, string>, [, , , genre, quoi] = req.url!.split('/'), cle = `${genre}/${champs.public_id}`;
    const repondre = (corps: object, code = 200) => { res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(corps)); };
    recus.push({ chemin: req.url!, champs, fichier: envoye && typeof envoye !== 'string' ? Buffer.from(await envoye.arrayBuffer()) : null });
    if (reglage.panne) { repondre({ error: { message: 'panne' } }, 500); return; }
    if (quoi === 'destroy') { repondre({ result: gardes.delete(cle) ? 'ok' : 'not found' }); return; }
    gardes.set(cle, recus.at(-1)!.fichier!);
    repondre({ secure_url: `https://res.cloudinary.com/nuage/${genre}/upload/v1/${champs.public_id}.${genre === 'image' ? 'jpg' : champs.format}`, ...(genre === 'video' && { duration: reglage.duree }) });
  })());
  await new Promise<void>((ok) => { s.listen(0, '127.0.0.1', ok); });
  const compte: Cloudinary = { nuage: 'nuage', cle: '123', secret: 'TRES-SECRET', api: `http://127.0.0.1:${(s.address() as AddressInfo).port}` };
  return { compte, recus, /** « image/volaille-link/abc… » */ gardes, reglage, fermer: () => { s.closeAllConnections(); s.close(); } };
}

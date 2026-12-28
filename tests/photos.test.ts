import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import sharp from 'sharp';
import { envoyerPhoto, lireCloudinary, photoDuDossier, preparerPhoto, type Cloudinary } from '../serveur/photos.ts';

const image = (width = 60, height = 40) => sharp({ create: { width, height, channels: 3, background: '#0b4a32' } });
const GPS = { IFD0: { Copyright: 'ELEVEUR-SECRET' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '14/1 45/1 30/1', GPSLongitudeRef: 'W', GPSLongitude: '17/1 20/1 10/1' } };
/** Vrai si le bloc EXIF contient le renvoi vers la position (étiquette 0x8825). */
const aUnePosition = (exif: Buffer | undefined): boolean => Boolean(exif && (exif.includes(Buffer.from([0x88, 0x25])) || exif.includes(Buffer.from([0x25, 0x88]))));

test('une photo avec une position GPS n’en a plus après traitement', async () => {
  const xmp = '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:exif="http://ns.adobe.com/exif/1.0/" exif:GPSLatitude="14,45.5N"/></rdf:RDF></x:xmpmeta>';
  for (const type of ['jpeg', 'png', 'webp'] as const) {
    const avant = await image().withExif(GPS).withXmp(xmp).toFormat(type).toBuffer();
    const m = await sharp(avant).metadata();
    assert.ok(aUnePosition(m.exif) && m.xmp, `la photo de test ${type} a bien une position`);
    const apres = await preparerPhoto(avant), n = await sharp(apres).metadata();
    assert.deepEqual([n.format, n.exif, n.xmp, n.iptc], ['jpeg', undefined, undefined, undefined], type);
    assert.doesNotMatch(apres.toString('latin1'), /Exif|GPS|SECRET|xmpmeta/, type);
  }
});

test('rien de caché ne reste dans une photo : commentaire, vignette, couleurs, texte ou vidéo collée au bout', async () => {
  const bloc = (code: number, texte: string) => { const t = Buffer.from(texte), b = Buffer.alloc(4); b.writeUInt16BE(0xff00 | code); b.writeUInt16BE(t.length + 2, 2); return Buffer.concat([b, t]); };
  const simple = await image().withExif(GPS).jpeg().toBuffer();
  // Un iPhone ou un Samsung peut écrire partout : après le début (COM, APP1, APP2, APP13), et derrière la fin de l'image (photo animée).
  const chargee = Buffer.concat([simple.subarray(0, 2), bloc(0xfe, 'SECRET-COM'), bloc(0xe1, 'SECRET-APP1'), bloc(0xe2, 'SECRET-APP2'), bloc(0xed, 'SECRET-IPTC'), simple.subarray(2), Buffer.from('ftypmp42 SECRET-VIDEO +14.7500-017.3500/')]);
  const apres = await preparerPhoto(chargee), texte = apres.toString('latin1');
  assert.doesNotMatch(texte, /SECRET|ftyp|14\.75|GPS|Exif/);
  // Il ne reste que l'image : ni commentaire (FE), ni aucun bloc d'application (E1 à EF).
  const codes: number[] = [];
  for (let i = 2; apres[i] === 0xff && apres[i + 1] !== 0xda; i += 2 + apres.readUInt16BE(i + 2)) codes.push(apres[i + 1]!);
  assert.deepEqual(codes.filter((c) => c === 0xfe || (c >= 0xe1 && c <= 0xef)), []);
  assert.deepEqual([...apres.subarray(-2)], [0xff, 0xd9], 'rien après la fin de l’image');
});

test('la photo est réduite à 1600 px, jamais agrandie, et remise à l’endroit', async () => {
  const taille = async (o: Buffer) => { const m = await sharp(await preparerPhoto(o)).metadata(); return [m.width, m.height]; };
  assert.deepEqual(await taille(await image(3200, 1600).jpeg().toBuffer()), [1600, 800]);
  assert.deepEqual(await taille(await image(60, 40).png().toBuffer()), [60, 40]);
  assert.deepEqual(await taille(await image(60, 40).withMetadata({ orientation: 6 }).jpeg().toBuffer()), [40, 60]);
});

test('photo trop lourde, faux fichier, photo coupée ou image géante : refusés avec une phrase simple', async () => {
  const bonne = await sharp({ create: { width: 400, height: 400, channels: 3, background: '#fff', noise: { type: 'gaussian', mean: 128, sigma: 40 } } }).jpeg().toBuffer();
  await assert.rejects(preparerPhoto(Buffer.concat([bonne, Buffer.alloc(8 * 1024 * 1024)])), { statusCode: 413, message: /trop lourde/ });
  const refuses: Record<string, Buffer> = {
    texte: Buffer.from('ceci n’est pas une photo'), vide: Buffer.alloc(0), svg: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'), gif: await image().gif().toBuffer(),
    'début de JPEG puis du texte': Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.from('<script>alert(1)</script>')]),
    'photo coupée': bonne.subarray(0, bonne.length / 2), 'image géante': await image(8000, 8000).png().toBuffer(),
  };
  for (const [nom, octets] of Object.entries(refuses)) await assert.rejects(preparerPhoto(octets), { statusCode: 400, message: /ne s’ouvre pas/ }, nom);
  await preparerPhoto(bonne); // un refus libère bien la place
});

test('CLOUDINARY_URL vide ou mal écrite : pas de photos, et pas de panne', () => {
  for (const v of [undefined, '', '  ', 'cloudinary://', 'cloudinary://<cle>:<secret>@nuage', 'https://exemple.sn']) assert.equal(lireCloudinary(v), null, v);
  assert.deepEqual(lireCloudinary('cloudinary://123:abc-D_9@mon-nuage'), { cle: '123', secret: 'abc-D_9', nuage: 'mon-nuage', api: 'https://api.cloudinary.com' });
});

test('seule une photo du dossier volaille-link de notre compte est acceptée', () => {
  const c = lireCloudinary('cloudinary://123:abc@nuage');
  const u = 'https://res.cloudinary.com/nuage/image/upload/v17/volaille-link/abc123.jpg';
  assert.ok(photoDuDossier(c, u));
  for (const faux of [u.replace('nuage', 'autre'), u.replace('volaille-link', 'ailleurs'), u.replace('https', 'http'), `${u}?x=1`, u.replace('abc123', '../abc'), 'https://pirate.example/volaille-link/a.jpg', `https://pirate.example/${u}`]) assert.ok(!photoDuDossier(c, faux), faux);
  assert.ok(!photoDuDossier(null, u));
});

test('l’envoi range la photo dans volaille-link, signe la demande et garde le secret (faux Cloudinary)', async () => {
  const recus: { chemin: string; champs: Record<string, string>; photo: Buffer }[] = [];
  let reponse = (id: string): [number, unknown] => [200, { secure_url: `https://res.cloudinary.com/nuage/image/upload/v1/${id}.jpg` }];
  const faux = createServer((req, res) => void (async () => {
    const morceaux: Buffer[] = [];
    for await (const m of req) morceaux.push(m as Buffer);
    const f = await new Response(new Uint8Array(Buffer.concat(morceaux)), { headers: { 'content-type': req.headers['content-type']! } }).formData();
    const champs = Object.fromEntries([...f].filter(([, v]) => typeof v === 'string')) as Record<string, string>;
    recus.push({ chemin: req.url!, champs, photo: Buffer.from(await (f.get('file') as Blob).arrayBuffer()) });
    const [code, corps] = reponse(champs.public_id!);
    res.writeHead(code, { 'content-type': 'application/json' }).end(JSON.stringify(corps));
  })());
  await new Promise<void>((ok) => faux.listen(0, '127.0.0.1', ok));
  try {
    const c: Cloudinary = { nuage: 'nuage', cle: '123', secret: 'TRES-SECRET', api: `http://127.0.0.1:${(faux.address() as AddressInfo).port}` };
    const photo = await preparerPhoto(await image().jpeg().toBuffer());
    assert.ok(photoDuDossier(c, await envoyerPhoto(c, photo)));
    const { chemin, champs, photo: envoyee } = recus[0]!;
    assert.equal(chemin, '/v1_1/nuage/image/upload');
    assert.equal(champs.asset_folder, 'volaille-link');
    assert.match(champs.public_id!, /^volaille-link\/[0-9a-f]{24}$/);
    assert.equal(champs.signature, createHash('sha1').update(`asset_folder=volaille-link&public_id=${champs.public_id}&timestamp=${champs.timestamp}TRES-SECRET`).digest('hex'));
    assert.ok(!JSON.stringify(champs).includes('TRES-SECRET'));
    assert.deepEqual(envoyee, photo);
    for (const r of [[401, { error: { message: 'Invalid api_key 123' } }], [200, {}], [200, { secure_url: 'https://pirate.example/a.jpg' }]] as [number, unknown][]) {
      reponse = () => r;
      await assert.rejects(envoyerPhoto(c, photo), { statusCode: 503, message: 'La photo n’est pas partie. Réessayez dans un moment.' });
    }
  } finally { faux.close(); faux.closeAllConnections(); }
  // L'exemple donné par la documentation de Cloudinary.
  assert.equal(createHash('sha1').update('public_id=sample_image&timestamp=1315060510abcd').digest('hex'), 'b4ad47fb4e25c7bf5f92a20089f9db59bc302313');
});

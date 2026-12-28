import assert from 'node:assert/strict';
import { test } from 'node:test';
import { preparerVocal } from '../serveur/vocal.ts';

const bloc = (type: string, ...contenu: Buffer[]): Buffer => { const c = Buffer.concat(contenu), t = Buffer.alloc(8); t.writeUInt32BE(c.length + 8); t.write(type, 4, 'latin1'); return Buffer.concat([t, c]); };
const SECRET = Buffer.from('SECRET Ferme de Modou +14.7500-017.3500/');
const mp4 = (marque: string): Buffer => Buffer.concat([bloc('ftyp', Buffer.from(`${marque}\0\0\0\0`)),
  bloc('moov', bloc('mvhd', Buffer.alloc(100, 1)), bloc('trak', bloc('tkhd', Buffer.alloc(80, 2)), bloc('udta', SECRET), bloc('mdia', bloc('mdhd', Buffer.alloc(24, 3)), bloc('meta', SECRET))), bloc('udta', bloc('meta', SECRET)), bloc('meta', SECRET)), bloc('uuid', SECRET), bloc('mdat', Buffer.from('LE SON'))]);

test('vocal : les fichiers de WhatsApp, d’un iPhone et d’un Android sont reconnus à leur contenu', () => {
  const mpeg = Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0x64]), Buffer.alloc(300)]);
  for (const [nom, o] of Object.entries({ 'WhatsApp (Ogg Opus)': Buffer.from('OggS\0\x02 OpusHead'), 'iPhone (M4A)': mp4('M4A '), 'iPhone récent (QuickTime)': mp4('qt  '), 'Android (MP4)': mp4('isom'), 'Android (3GP)': mp4('3gp4'), 'Android (AMR)': Buffer.from('#!AMR\n son'), MP3: mpeg, AAC: Buffer.concat([Buffer.from([0xff, 0xf1, 0x50, 0x80]), Buffer.alloc(300)]) }))
    assert.ok(preparerVocal(o).length, nom);
  for (const [nom, o] of Object.entries({ vide: Buffer.alloc(0), texte: Buffer.from('un texte ordinaire'), JPEG: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 1, 1]), PNG: Buffer.from('\x89PNG\r\n\x1a\n rien', 'latin1'), 'étiquettes sans son': Buffer.from('ID3\x04\0\0\0\0\0\x05abcde', 'latin1') }))
    assert.throws(() => preparerVocal(o), { statusCode: 400 }, nom);
  assert.throws(() => preparerVocal(Buffer.concat([mpeg, Buffer.alloc(8 * 1024 * 1024)])), { statusCode: 413 });
});

test('vocal : le nom du lieu et la position écrits par un téléphone sont effacés, sans toucher au son', () => {
  const avant = mp4('M4A '), copie = Buffer.from(avant), apres = preparerVocal(avant);
  assert.match(avant.toString('latin1'), /SECRET/);
  assert.doesNotMatch(apres.toString('latin1'), /SECRET|Modou|14\.75|udta|meta|uuid/);
  assert.equal(apres.length, avant.length, 'rien ne bouge dans le fichier : le son reste à sa place');
  assert.match(apres.toString('latin1'), /mvhd[\s\S]*tkhd[\s\S]*mdhd[\s\S]*LE SON/);
  assert.deepEqual(avant, copie, 'le fichier reçu n’est pas changé');

  const son = Buffer.concat([Buffer.from([0xff, 0xfb, 0x90, 0x64]), Buffer.alloc(300, 7)]);
  const devant = Buffer.concat([Buffer.from([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, SECRET.length]), SECRET]), derriere = Buffer.concat([Buffer.from('TAG'), SECRET, Buffer.alloc(125 - SECRET.length)]);
  assert.deepEqual(preparerVocal(Buffer.concat([devant, devant, son, derriere])), son);
  // Des tailles fausses ne font ni boucler ni sortir du fichier.
  for (const taille of [0, 1, 7, 0xffffffff]) { const faux = mp4('M4A '); faux.writeUInt32BE(taille, 16); assert.equal(preparerVocal(faux).length, faux.length); }
});

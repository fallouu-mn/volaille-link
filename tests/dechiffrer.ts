import assert from 'node:assert/strict';
import { createDecipheriv, createECDH, createHmac } from 'node:crypto';

/** Ce que fait le téléphone : il retrouve le message avec sa clé privée. Écrit à part, pour ne pas vérifier le code avec lui-même. */
export function dechiffrer(recu: Buffer, prive: Buffer, secret: Buffer): string {
  const h = (k: Buffer, ...t: (Buffer | string)[]) => { const m = createHmac('sha256', k); for (const x of t) m.update(x); return m.digest(); };
  const sel = recu.subarray(0, 16), lui = recu.subarray(21, 21 + recu[20]!), moi = createECDH('prime256v1');
  moi.setPrivateKey(prive);
  const prk = h(sel, h(h(secret, moi.computeSecret(lui)), 'WebPush: info\0', moi.getPublicKey(), lui, '\x01')), reste = recu.subarray(21 + recu[20]!);
  const d = createDecipheriv('aes-128-gcm', h(prk, 'Content-Encoding: aes128gcm\0\x01').subarray(0, 16), h(prk, 'Content-Encoding: nonce\0\x01').subarray(0, 12));
  d.setAuthTag(reste.subarray(-16));
  const clair = Buffer.concat([d.update(reste.subarray(0, -16)), d.final()]);
  assert.equal(clair.at(-1), 2);
  return clair.subarray(0, -1).toString();
}

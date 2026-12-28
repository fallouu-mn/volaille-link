import { createCipheriv, createECDH, createHmac, createPrivateKey, createPublicKey, randomBytes, sign, type ECDH } from 'node:crypto';

/** Un téléphone qui accepte les notifications. Ses deux clés viennent de lui : seul lui peut lire le message. */
export interface Abonnement { adresse: string; cle: string; secret: string }
export interface Vapid { publique: string; privee: string; contact: string }
/** `fini` : ce téléphone n'accepte plus rien, on l'oublie. `panne` : on peut réessayer. `refus` : nos clés ou notre message ne vont pas. */
export type Resultat = 'parti' | 'fini' | 'panne' | 'refus';

const b64 = (s: string): Buffer => Buffer.from(s, 'base64url');
const hmac = (cle: Buffer, texte: Buffer): Buffer => createHmac('sha256', cle).update(texte).digest();
const UN = Buffer.from([1]);

/** Une clé publique P-256 entière : 65 octets, qui commencent par 4. */
const clePublique = (s: string): boolean => /^[\w-]{87}$/.test(s) && b64(s).length === 65 && b64(s)[0] === 4;

/**
 * Les services de notification des navigateurs : Google (Chrome, Samsung), Mozilla, Apple et Microsoft. Aucune autre adresse n'est acceptée :
 * sinon, un abonnement inventé ferait appeler n'importe quel serveur par le nôtre.
 */
const SERVICES = [/^fcm\.googleapis\.com$/, /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/];
export function abonnementPermis(a: Abonnement): boolean {
  let u: URL;
  try { u = new URL(a.adresse); } catch { return false; }
  return u.protocol === 'https:' && !u.port && !u.username && !u.password && a.adresse.length <= 700 && SERVICES.some((s) => s.test(u.hostname)) && clePublique(a.cle) && b64(a.secret).length === 16;
}

/** Rien de réglé : `null`. Mal réglé : `undefined`, et le serveur démarre quand même sans notifications. */
export function lireVapid(e: Record<string, string | undefined>): Vapid | null | undefined {
  const publique = e.VAPID_PUBLIC?.trim() ?? '', privee = e.VAPID_PRIVATE?.trim() ?? '', contact = e.VAPID_CONTACT?.trim() ?? '';
  if (!publique && !privee && !contact) return null;
  if (!clePublique(publique) || b64(privee).length !== 32 || !/^(mailto:\S+@\S+\.\S+|https:\/\/\S+)$/.test(contact)) return undefined;
  const paire = createECDH('prime256v1');
  try { paire.setPrivateKey(b64(privee)); } catch { return undefined; }
  return paire.getPublicKey().equals(b64(publique)) ? { publique, privee, contact } : undefined;
}
export function creerCles(): { publique: string; privee: string } {
  const p = createECDH('prime256v1');
  p.generateKeys();
  // La clé privée perd parfois ses zéros du début : on la remet toujours à 32 octets.
  return { publique: p.getPublicKey().toString('base64url'), privee: Buffer.concat([Buffer.alloc(32), p.getPrivateKey()]).subarray(-32).toString('base64url') };
}

/** Chiffre le message pour un seul téléphone (RFC 8291). `essai` : les valeurs de l'exemple de la norme, pour le test. */
export function chiffrer(message: string, a: Pick<Abonnement, 'cle' | 'secret'>, essai?: { prive: Buffer; sel: Buffer }): Buffer {
  const nous: ECDH = createECDH('prime256v1');
  if (essai) nous.setPrivateKey(essai.prive); else nous.generateKeys();
  const sel = essai?.sel ?? randomBytes(16), lui = b64(a.cle), moi = nous.getPublicKey();
  const ikm = hmac(hmac(b64(a.secret), nous.computeSecret(lui)), Buffer.concat([Buffer.from('WebPush: info\0'), lui, moi, UN]));
  const prk = hmac(sel, ikm);
  const cle = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16), nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12);
  const c = createCipheriv('aes-128-gcm', cle, nonce), taille = Buffer.alloc(4);
  taille.writeUInt32BE(4096);
  // Le 2 à la fin dit que c'est le seul morceau.
  return Buffer.concat([sel, taille, Buffer.from([moi.length]), moi, c.update(Buffer.concat([Buffer.from(message), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}

/** La signature qui prouve au service que le message vient de nous (RFC 8292). Valable 12 heures, pour ce service seulement. */
export function signer(adresse: string, v: Vapid, maintenant: number = Date.now()): string {
  const point = b64(v.publique), partie = (o: object): string => Buffer.from(JSON.stringify(o)).toString('base64url');
  const corps = `${partie({ typ: 'JWT', alg: 'ES256' })}.${partie({ aud: new URL(adresse).origin, exp: Math.floor(maintenant / 1000) + 12 * 3600, sub: v.contact })}`;
  const cle = createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: point.subarray(1, 33).toString('base64url'), y: point.subarray(33).toString('base64url'), d: v.privee } });
  return `vapid t=${corps}.${sign('sha256', Buffer.from(corps), { key: cle, dsaEncoding: 'ieee-p1363' }).toString('base64url')}, k=${v.publique}`;
}
/** Pour les tests : la clé publique, prête à vérifier une signature. */
export const enCle = (publique: string) => createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: b64(publique).subarray(1, 33).toString('base64url'), y: b64(publique).subarray(33).toString('base64url') } });

/** Envoie un message à un téléphone. Ne lève jamais d'erreur, et n'écrit nulle part l'adresse du téléphone. `garder` : secondes pendant lesquelles un téléphone éteint peut encore le recevoir. */
export async function pousser(a: Abonnement, message: string, garder: number, v: Vapid, vers: typeof fetch = fetch): Promise<Resultat> {
  try {
    const corps = chiffrer(message, a);
    const r = await vers(a.adresse, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10_000), body: new Uint8Array(corps),
      headers: { Authorization: signer(a.adresse, v), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(garder), Urgency: 'high' } });
    await r.body?.cancel();
    return r.ok ? 'parti' : r.status === 404 || r.status === 410 ? 'fini' : r.status === 429 || r.status >= 500 ? 'panne' : 'refus';
  } catch { return 'panne'; }
}

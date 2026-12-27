import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

export class Occupe extends Error {}

/** Au plus `max` travaux en même temps, et `attente` qui patientent. Au-delà : refus immédiat. */
export function creerFile(max: number, attente: number): <T>(travail: () => Promise<T>) => Promise<T> {
  let enCours = 0;
  const suivants: (() => void)[] = [];
  return async (travail) => {
    if (enCours < max) enCours++;
    else if (suivants.length >= attente) throw new Occupe('Trop de vérifications en même temps');
    else await new Promise<void>((pret) => { suivants.push(pret); });
    try { return await travail(); } finally {
      const suivant = suivants.shift();
      if (suivant) suivant(); else enCours--; // la place passe directement au suivant
    }
  };
}

// 32 Mo par calcul, 2 à la fois : jamais plus de 64 Mo.
const N = 2 ** 15, R = 8, P = 3, TAILLE = 32;
const file = creerFile(2, 20);
const deriver = (motDePasse: string, sel: Buffer, taille: number, o: ScryptOptions): Promise<Buffer> => file(() => new Promise((ok, non) => {
  scrypt(motDePasse.normalize('NFC'), sel, taille, { ...o, maxmem: 64 * 1024 * 1024 }, (e, cle) => { if (e) non(e); else ok(cle); });
}));

export async function hacher(motDePasse: string): Promise<string> {
  const sel = randomBytes(16);
  const cle = await deriver(motDePasse, sel, TAILLE, { N, r: R, p: P });
  return ['scrypt', N, R, P, sel.toString('base64url'), cle.toString('base64url')].join('$');
}

// Un numéro inconnu passe par le même calcul : même durée, donc rien à deviner.
const PERSONNE = ['scrypt', N, R, P, randomBytes(16).toString('base64url'), randomBytes(TAILLE).toString('base64url')].join('$');

export async function verifier(motDePasse: string, garde: string | undefined): Promise<boolean> {
  const [, n, r, p, sel = '', cle = ''] = (garde ?? PERSONNE).split('$');
  const attendue = Buffer.from(cle, 'base64url');
  const obtenue = await deriver(motDePasse, Buffer.from(sel, 'base64url'), attendue.length, { N: Number(n), r: Number(r), p: Number(p) });
  return timingSafeEqual(obtenue, attendue) && garde !== undefined;
}

/** La raison du refus, ou null si le mot de passe convient. */
export function refusMotDePasse(motDePasse: string, telephone: string): string | null {
  if (motDePasse.trim().length < 12) return 'Le mot de passe doit avoir au moins 12 caractères.';
  if (motDePasse.length > 200) return 'Le mot de passe est trop long.';
  if (motDePasse.replace(/\D/g, '').includes(telephone.slice(-9))) return 'Le mot de passe ne doit pas contenir le numéro de téléphone.';
  return null;
}

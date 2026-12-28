import type { Langue } from './metier.ts';

/** « 1 250 », avec une espace qui ne se coupe pas. */
export const nombre = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');

// Babacar peut ajouter ses propres types. On accorde seulement un nom qui commence par un de ces mots : pour les autres, on n'invente rien.
const VOLAILLES = new Set(['poulet', 'poule', 'poulette', 'poularde', 'poussin', 'coq', 'coquelet', 'chapon', 'pintade', 'pintadeau', 'dinde', 'dindon', 'canard', 'canette', 'caille', 'oie', 'pigeon']);
// À partir de là, plus rien ne change : « de chair », « du pays », « à rôtir ».
const LIENS = new Set(['de', 'du', 'des', 'd', 'à', 'a', 'au', 'aux', 'en', 'avec', 'sans', 'pour', 'sur', 'et', 'ou']);
const FIXES = new Set(['bio', 'extra', 'standard', 'label', 'marron', 'orange', 'prêt']);
const pluriel = (mot: string): string => (/[sxz]$/i.test(mot) || !/\p{L}$/u.test(mot) || FIXES.has(mot.toLowerCase()) ? mot : /(eau|eu)$/i.test(mot) ? `${mot}x` : /al$/i.test(mot) ? `${mot.slice(0, -2)}aux` : `${mot}s`);

/** « Poulet fermier » pour un seul, « Poulets fermiers » pour plusieurs. `null` : ce nom ne s'accorde pas tout seul. */
function accorder(n: number, type: string, langue: Langue): string | null {
  const mots = type.trim().split(/\s+/);
  if (langue === 'wo') {
    // « Ginaaru tool » : un poulet. « ginaari tool » : plusieurs. Pareil pour « gu ndaw » et « yu ndaw ».
    if (!/^ginaar[ui]?$/i.test(mots[0]!)) return null;
    return n > 1 ? mots.map((m, i) => (i === 0 ? m.replace(/u$/, 'i') : i === 1 && m === 'gu' ? 'yu' : m)).join(' ') : mots.join(' ');
  }
  // Un nom déjà écrit au pluriel, « Poulets fermiers », ne va pas avec un seul poulet.
  const premier = mots[0]!.toLowerCase(), deja = !VOLAILLES.has(premier) && VOLAILLES.has(premier.replace(/[sx]$/, ''));
  if (!VOLAILLES.has(premier) && !(deja && n > 1)) return null;
  if (n <= 1) return mots.join(' ');
  const lien = mots.findIndex((m) => LIENS.has(m.toLowerCase().split(/['’]/)[0]!) && !FIXES.has(m.toLowerCase())), fin = lien < 0 ? mots.length : lien;
  // Un nom propre reste tel quel : « Poulets Brahma ».
  return mots.map((m, i) => (i >= fin || (i > 0 && /^\p{Lu}/u.test(m)) ? m : pluriel(m))).join(' ');
}

/** Le nom du type, accordé avec le nombre : « Poulets fermiers ». Un nom qu'on ne sait pas accorder reste comme Babacar l'a écrit. */
export const typeAccorde = (n: number, type: string, langue: Langue = 'fr'): string => accorder(n, type, langue) ?? type;

/** « 600 poulets de chair », « 1 poulet fermier », « 200 ginaari tool ». Un nom qu'on ne sait pas accorder se met à part : « 600 poulets, Brahma ». */
export function tant(n: number, type: string, langue: Langue = 'fr'): string {
  const t = accorder(n, type, langue);
  return t ? `${nombre(n)} ${t[0]!.toLowerCase()}${t.slice(1)}` : `${nombre(n)} ${langue === 'wo' ? 'ginaar' : n > 1 ? 'poulets' : 'poulet'}, ${type}`;
}

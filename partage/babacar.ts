/**
 * La photo et le vocal de Babacar, livrés avec le site (`site/public/`). Babacar est d'accord pour qu'ils soient publics.
 * Les siens, ajoutés dans Réglages, passent devant ; « Retirer » enlève aussi ceux-ci (voir la migration 018).
 */
export const DEFAUT = {
  photoUrl: '/images/babacar-760.webp',
  /** Son visage de près, pour une toute petite image. */
  visageUrl: '/images/babacar-visage.webp',
  vocalUrl: '/babacar-vocal.mp3',
  /** Ses mots en français. Le wolof manque encore : on attend les siens, on n'invente rien. */
  vocalTexteFr: 'Je m’appelle Babacar Jean Ndiaye. Ce site est fait pour vous, pour vendre et acheter des poulets facilement, rapidement et en toute confiance.',
} as const;

/** Les tailles de la photo livrée avec le site : le téléphone prend la plus légère qui suffit. Rien pour une photo ajoutée par Babacar. */
export const taillesPhoto = (url: string): string | undefined => (url === DEFAUT.photoUrl ? [480, 760, 1080].map((l) => `/images/babacar-${l}.webp ${l}w`).join(', ') : undefined);

interface Regles { photo: string | null; photoRetiree: boolean; vocal: string | null; vocalRetire: boolean; texteFr: string | null; texteWo: string | null }
/** Ce qui est vraiment sur le site : ce que Babacar a ajouté, sinon les fichiers livrés avec le site, sinon rien s'il les a retirés. */
export function surLeSite(r: Regles): { photoUrl: string | null; visageUrl: string | null; vocal: { url: string; texteFr: string; texteWo: string | null } | null } {
  return {
    photoUrl: r.photo ?? (r.photoRetiree ? null : DEFAUT.photoUrl),
    visageUrl: r.photo ?? (r.photoRetiree ? null : DEFAUT.visageUrl),
    vocal: r.vocal ? { url: r.vocal, texteFr: r.texteFr ?? '', texteWo: r.texteWo } : r.vocalRetire ? null : { url: DEFAUT.vocalUrl, texteFr: DEFAUT.vocalTexteFr, texteWo: null },
  };
}

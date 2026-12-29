/*
 * Plusieurs lots du même poulet, dans la même zone et pour le même jour, font une seule ligne sur le site. Le client choisit ensuite le poids.
 * Seulement ce que le site connaît déjà : ni prix, ni éleveur.
 */
import type { OffrePublique } from './modeles.ts';
import { lirePoids } from './poids.ts';

/** Un poids à choisir. Chez deux éleveurs, le même poids se compte ensemble. */
export interface ChoixPoids { cle: string; stock: number; offres: readonly OffrePublique[] }
export interface Groupe {
  cle: string;
  /** Une offre pour toute la ligne : la photo et l'adresse d'un vrai lot, et le stock de tous les poids qui restent. */
  vitrine: OffrePublique;
  /** Du plus léger au plus lourd, les épuisés compris. */
  choix: readonly ChoixPoids[];
}

const cleGroupe = (o: OffrePublique): string => `${o.typeId}|${o.zone}|${o.disponibleLe ?? ''}`;
// Une réservation tient sur un seul arrivage : deux arrivages du même poids restent deux choix.
const cleChoix = (o: OffrePublique): string => `${lirePoids(o.poids)?.join('-') ?? (o.poids ?? '').trim().toLowerCase()}|${o.sexe ?? ''}|${o.disponibleLe ? o.id : ''}`;
const poidsDepart = (c: ChoixPoids): number => { const p = lirePoids(c.offres[0]!.poids); return p ? p[0] * 100_000 + p[1] : Infinity; };
const ranger = <T>(liste: readonly T[], cle: (x: T) => string): [string, T[]][] => {
  const m = new Map<string, T[]>();
  for (const x of liste) m.set(cle(x), [...(m.get(cle(x)) ?? []), x]);
  return [...m];
};
const somme = (l: readonly OffrePublique[], quoi: 'stock' | 'stockReference'): number => l.reduce((t, o) => t + o[quoi], 0);

/** `quantite` : seulement les poids où il y en a assez. L'ordre des offres reste le même. */
export function regrouper(offres: readonly OffrePublique[], quantite = 0): Groupe[] {
  return ranger(offres, cleGroupe).flatMap(([cle, lots]) => {
    const choix = ranger(lots, cleChoix).map(([c, l]): ChoixPoids => ({ cle: c, stock: somme(l, 'stock'), offres: l })).filter((c) => c.stock >= quantite).sort((a, b) => poidsDepart(a) - poidsDepart(b) || a.offres[0]!.id - b.offres[0]!.id);
    const tous = choix.flatMap((c) => c.offres), restent = tous.filter((o) => o.stock > 0), montres = restent.length ? restent : tous;
    const premiere = [...montres].sort((a, b) => Number(Boolean(b.photoUrl)) - Number(Boolean(a.photoUrl)) || b.stock - a.stock || a.id - b.id)[0];
    return premiere ? [{ cle, choix, vitrine: { ...premiere, stock: somme(montres, 'stock'), stockReference: somme(montres, 'stockReference') } }] : [];
  });
}

/** Les poids qui restent, une fois chacun. Tout est épuisé : tous les poids. */
export function poidsRestants(g: Groupe): string[] {
  const restent = g.choix.filter((c) => c.stock > 0);
  return [...new Map((restent.length ? restent : g.choix).flatMap((c): [string, string][] => (c.offres[0]!.poids ? [[c.cle.split('|')[0]!, c.offres[0]!.poids]] : []))).values()];
}
/** Un lot qui reste n'a pas de poids : le client le demande à Babacar. */
export const sansPoids = (g: Groupe): boolean => g.choix.some((c) => !c.offres[0]!.poids && (c.stock > 0 || !g.vitrine.stock));
/** Le lot qui reçoit la demande : le plus petit qui suffit, sinon le plus grand. Babacar complète avec les autres. */
export function lotPour(c: ChoixPoids, quantite: number): OffrePublique {
  const l = [...c.offres].sort((a, b) => a.stock - b.stock || a.id - b.id);
  return l.find((o) => o.stock >= quantite) ?? l.at(-1)!;
}
/** De la plus jeune à la plus vieille. Rien si un seul lot n'a pas son âge : on ne devine pas. */
export function ages(c: ChoixPoids): [number, number] | null {
  const l = c.offres.map((o) => o.ageSemaines);
  return l.every((a) => a !== null) ? [Math.min(...l), Math.max(...l)] : null;
}

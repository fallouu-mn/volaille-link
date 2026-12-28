import type { SurBabacar } from '../../../partage/modeles.ts';

export type Place = keyof Pick<SurBabacar, 'photoUrl' | 'photoTravailUrl' | 'photoLivraisonUrl'>;
/** La forme de chaque photo (largeur / hauteur), la même que sur le site : `.portrait` et `.autour` dans accueil.css. */
export const CADRES: Record<Place, number> = { photoUrl: 4 / 5, photoTravailUrl: 3 / 2, photoLivraisonUrl: 1 };
export const ZOOM_MAX = 4;

/** Le centre du cadre dans l'image, en parts de 0 à 1, et l'agrandissement. */
export interface Vue { x: number; y: number; zoom: number }
/** Le cadre au départ. Pour le visage, il part du haut : la tête n'est jamais coupée si la photo est plus haute que le cadre. */
export const depart = (place: Place, image: number): Vue => borner({ x: 0.5, y: place === 'photoUrl' ? 0 : 0.5, zoom: 1 }, image, CADRES[place]);

/** La part de l'image visible dans le cadre. À `zoom` 1, le cadre est rempli sans bord vide. `image` : largeur / hauteur. */
export const visible = (image: number, cadre: number, zoom: number): { l: number; h: number } =>
  ({ l: Math.min(1, cadre / image) / zoom, h: Math.min(1, image / cadre) / zoom });

/** Le cadre ne sort jamais de l'image. */
export function borner(v: Vue, image: number, cadre: number): Vue {
  const zoom = Math.min(ZOOM_MAX, Math.max(1, v.zoom)), { l, h } = visible(image, cadre, zoom);
  const entre = (n: number, part: number): number => Math.min(1 - part / 2, Math.max(part / 2, n));
  return { x: entre(v.x, l), y: entre(v.y, h), zoom };
}

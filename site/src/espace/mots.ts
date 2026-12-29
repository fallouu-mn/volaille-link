import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { etatPoulets, francs as enFrancs, jourDakar, poulets } from '../../../partage/metier.ts';
import type { CommandeEspace, GenreClient, Moyen } from '../../../partage/modeles.ts';

export const GENRES: [GenreClient, string][] = [['PARTICULIER', 'Pour la maison'], ['RESTAURANT', 'Restaurant'], ['HOTEL', 'Hôtel'], ['TRAITEUR', 'Traiteur']];
export const nomGenre = (g: GenreClient): string => GENRES.find(([k]) => k === g)![1];
export const MOYENS: [Moyen, string, string][] = [['ESPECES', 'Espèces', 'en espèces'], ['WAVE', 'Wave', 'par Wave'], ['ORANGE_MONEY', 'Orange Money', 'par Orange Money'], ['MIXX', 'Mixx by Yas', 'par Mixx by Yas'], ['CARTE', 'Carte bancaire', 'par carte'], ['CHEQUE', 'Chèque', 'par chèque']];
export const parMoyen = (m: Moyen): string => MOYENS.find(([k]) => k === m)![2];
export const ORIGINES = { SITE: 'Depuis le site', TELEPHONE: 'Reçue par téléphone', VISITE: 'Reçue en personne' } as const;

/** « 420 », ou null si ce n'est pas un nombre entier. */
export const entier = (t: string): number | null => (/^\d{1,8}$/.test(t.trim()) ? Number(t) : null);
/** À l'écran, un montant ne se coupe jamais en deux lignes. */
export const francs = (n: number): string => enFrancs(n).replaceAll(' ', '\u00a0').replace('-', '−');
/** « 12 480 », sans coupure. */
export const nb = (n: number): string => francs(n).slice(0, -2);
/** « 1 commande », « 3 jours », « 2 mois ». */
export const compte = (n: number, mot: string): string => `${nb(n)}\u00a0${accord(n, mot)}`;
export const maj = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
export const sansCoupure = (texte: string): string => texte.replace(/(\d) (?=\d{3}|F\b)/g, '$1\u00a0');
/** « 300 arrivés sur 400 annoncés », « aucun arrivé ». */
export const arrives = (n: number): string => (n ? `${n} arrivé${n > 1 ? 's' : ''}` : 'aucun arrivé');
export { poulets };
/** « livré » pour un poulet, « livrés » pour plusieurs. */
export const accord = (n: number, mot: string): string => (n > 1 ? `${mot}s` : mot);

const dateLongue = (d: Date, plus: Intl.DateTimeFormatOptions = {}): string => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC', ...plus }).replace(/\b1 (?=\p{L})/u, '1er ');
export const enDate = (j: string): string => dateLongue(new Date(`${j}T12:00:00Z`));
/** « 29 déc. » : dans une colonne étroite. */
export const enDateCourte = (j: string): string => dateLongue(new Date(`${j}T12:00:00Z`), { month: 'short' }).replace(' ', '\u00a0');
/** « 5 000 F », ou « 5 000 F perdus » : jamais un signe moins dans une phrase. */
/** `clair` : à côté d'une perte, un gain se dit aussi. */
export const ditGain = (n: number, clair = false): string => (n < 0 ? `${francs(-n)} perdus` : clair && n > 0 ? `${francs(n)} gagnés` : francs(n));
/** « mardi 29 décembre » */
export const nomDuJour = (j: string): string => dateLongue(new Date(`${j}T12:00:00Z`), { weekday: 'long' });
/** « il y a 12 min », « il y a 2 h » ; en toutes lettres : « il y a 2 heures ». */
export function ilYA(moment: string, lettres = false): string {
  const min = Math.floor((Date.now() - Date.parse(moment)) / 60_000), h = Math.floor(min / 60), j = Math.floor(h / 24);
  if (min < 1) return 'à l’instant';
  return `il\u00a0y\u00a0a\u00a0${j ? compte(j, 'jour') : lettres ? (h ? compte(h, 'heure') : compte(min, 'minute')) : h ? `${h}\u00a0h` : `${min}\u00a0min`}`;
}
/** Un moment du serveur, au jour de Dakar. */
export const leJour = (moment: string): string => enDate(jourDakar(new Date(moment)));
export const enMois = (mois: string): string => new Date(`${mois}-15T12:00:00Z`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export function ditJour(j: string | null): string {
  if (!j) return 'date à préciser';
  const ecart = Math.round((Date.parse(j) - Date.parse(jourDakar())) / 86_400_000);
  return ecart === 0 ? 'aujourd’hui' : ecart === 1 ? 'demain' : ecart === -1 ? 'hier' : dateLongue(new Date(`${j}T12:00:00Z`), { weekday: 'long' });
}

/** Le premier jour possible pour un arrivage. */
export const demain = (): string => jourDakar(new Date(Date.now() + 86_400_000));

/** Un numéro facile à lire, qui ne se coupe jamais en fin de ligne. À l'étranger, l'indicatif reste devant. */
export const numero = (t: string): string => t.replace(/^\+221(\d\d)(\d{3})(\d\d)(\d\d)$/, '$1\u00a0$2\u00a0$3\u00a0$4');
export const quoi = (c: Pick<CommandeEspace, 'quantite' | 'nomType'>): string => (c.nomType ? `${c.quantite} × ${c.nomType}` : poulets(c.quantite));
/** « 200 poulets, vivants, type à conseiller » : le client du site a choisi « Babacar me conseille ». */
export const quoiTout = (c: Pick<CommandeEspace, 'quantite' | 'nomType' | 'poids' | 'pretACuire' | 'origine'>): string =>
  `${quoi(c)}, ${c.poids ? `${c.poids}, ` : ''}${etatPoulets(c.quantite, c.pretACuire)}${!c.nomType && c.origine === 'SITE' ? ', type à conseiller' : ''}`;

/** La recherche envoie vers un écran avec la fiche à ouvrir. */
export function useAOuvrir<T extends { id: number }>(liste: readonly T[] | undefined | null, ouvrir: (x: T) => void): void {
  const { state, pathname } = useLocation() as { state: { ouvrir?: number } | null; pathname: string };
  const aller = useNavigate();
  const id = state?.ouvrir;
  useEffect(() => {
    if (!id || !liste) return;
    const x = liste.find((e) => e.id === id);
    if (x) ouvrir(x);
    void aller(pathname, { replace: true, state: null });
  }, [aller, id, liste, ouvrir, pathname]);
}

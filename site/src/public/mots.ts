import { nombre } from '../../../partage/accords.ts';
import { etatPoulets, jourDakar, type Langue } from '../../../partage/metier.ts';
import { poidsRestants, sansPoids, type Groupe } from '../../../partage/lots.ts';
import type { Accueil, Moyen, OffrePublique } from '../../../partage/modeles.ts';
import { ditKg, TRANCHES } from '../../../partage/poids.ts';
import { GENRES, MOYENS, remplir, TEXTES } from '../../../partage/textes.ts';

const rang = (l: Langue): 0 | 1 => (l === 'wo' ? 1 : 0);

export { nombre };
/** « 1 poulet », « 1 250 poulets » */
export const nPoulets = (n: number, langue: Langue): string => `${nombre(n)} ${TEXTES[n > 1 ? 'poulets' : 'poulet'][rang(langue)]}`;
/** « Vivant », ou « Vivants » à partir de deux. */
export const enEtat = (quantite: number, pret: boolean, langue: Langue): string => { const e = etatPoulets(quantite, pret, langue); return e[0]!.toUpperCase() + e.slice(1); };

/** « 10 janvier », dans la langue choisie. Les mois viennent de nos textes : tous les téléphones ne connaissent pas le wolof. */
export function enDate(jour: string, langue: Langue): string {
  const [, mois, j] = jour.split('-').map(Number) as [number, number, number];
  return `${j === 1 && langue === 'fr' ? '1er' : j} ${TEXTES.mois[rang(langue)][mois - 1]}`;
}

/** « Version du 28 décembre 2026 » */
export const enVersion = (jour: string, modele: string, langue: Langue): string => remplir(modele, { date: `${enDate(jour, langue)} ${jour.slice(0, 4)}` });

/** La vraie date de mise à jour du stock. */
export function miseAJour(moment: string, langue: Langue): string {
  const jour = jourDakar(new Date(moment)), t = (c: 'maj_jour' | 'maj_hier' | 'maj_le'): string => TEXTES[c][rang(langue)];
  if (jour >= jourDakar()) return t('maj_jour');
  if (jour === jourDakar(new Date(Date.now() - 86_400_000))) return t('maj_hier');
  return remplir(t('maj_le'), { date: enDate(jour, langue) });
}

/** « espèces, Wave ou chèque » */
export function listeMoyens(moyens: readonly Moyen[], langue: Langue): string {
  const l = moyens.map((m) => MOYENS[m][rang(langue)]);
  return l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${TEXTES.ou[rang(langue)]} ${l.at(-1)}`;
}

/** Le type du poulet dans la langue choisie, tel que Babacar l'a écrit. */
export const nomType = (o: Pick<OffrePublique, 'nomFr' | 'nomWo'>, langue: Langue): string => (langue === 'wo' ? o.nomWo : o.nomFr);
/** « 1,5 à 1,8 kg » devient « 1,5 – 1,8 kg » : se lit dans les deux langues. Un poids ne se coupe jamais en deux lignes. */
export const enPoids = (poids: string): string => poids.replace(/\s+à\s+/g, '\u00a0–\u2060\u00a0').replace(/\s+kg$/, '\u00a0kg');
/** « 1,5 – 1,8 kg », « 1,5 – 1,8 kg ou 2 – 2,3 kg », puis « 3 poids au choix ». Sans poids : « Poids à demander à Babacar ». */
export function enChoix(g: Groupe, langue: Langue): string {
  const l = poidsRestants(g), inconnu = sansPoids(g);
  if (!l.length) return TEXTES.poids_dem[rang(langue)];
  if (inconnu && l.length === 1) return remplir(TEXTES.poids_ou[rang(langue)], { p: enPoids(l[0]!) });
  return l.length > 2 || inconnu ? remplir(TEXTES.poids_n[rang(langue)], { n: l.length }) : l.map(enPoids).join(` ${TEXTES.ou[rang(langue)]} `);
}
/** « Moins de 1,5 kg », « 1,5 – 2 kg », « 2 kg et plus » */
export function enTranche(i: number, langue: Langue): string {
  const [de, a] = TRANCHES[i]!;
  return !de ? remplir(TEXTES.poids_moins[rang(langue)], { n: ditKg(a) }) : a === Infinity ? remplir(TEXTES.poids_plus[rang(langue)], { n: ditKg(de) }) : `${ditKg(de)} – ${ditKg(a)} kg`;
}
/** « 7 semaines », ou « 6 – 8 semaines » */
export const enAge = ([de, a]: readonly [number, number], langue: Langue): string => remplir(TEXTES[a > 1 ? 'semaines' : 'semaine'][rang(langue)], { n: de === a ? a : `${de}\u00a0–\u2060\u00a0${a}` });
/** Le numéro de Babacar, facile à lire : « +221 77 483 63 90 ». */
export const enNumero = (n: string): string => n.replace(/^(\+221)(\d\d)(\d{3})(\d\d)(\d\d)$/, '$1\u00a0$2\u00a0$3\u00a0$4\u00a0$5');

const simple = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
/** Le nom montré dit déjà le genre : « Restaurant Chez Mame ». On ne l'écrit pas une deuxième fois. */
export const ditGenre = (a: Pick<Accueil['avis'][number], 'nom' | 'genre'>): boolean => ([0, 1] as const).some((l) => simple(a.nom ?? '').split(/[^\p{L}]+/u).includes(simple(TEXTES.quis[l][GENRES.indexOf(a.genre)]!)));

/** Un avis reste le temps de le lire, et jamais moins de cinq secondes. */
export const dureeAvis = (texte: string): number => Math.max(5000, texte.trim().split(/\s+/).length * 330);
/** Babacar a parfois déjà mis les guillemets du client : le site met les siens, une seule fois. */
export const sansGuillemets = (texte: string): string => { const t = texte.trim(), dedans = /^(?:«|“|"|”)\s*([^«»“”"]*?)\s*(?:»|”|"|“)$/s.exec(t); return dedans?.[1] || t; };

/** « 8 h », et « minuit » pour 0 ou 24, jamais « 24 h ». */
export const enHeure = (h: number, langue: Langue): string => (h % 24 === 0 ? TEXTES.minuit : TEXTES.heure)[rang(langue)].replace('{n}', String(h));

/** « 14 h 05 », ou « 14h05 » en wolof. */
export const enHeureExacte = (m: Date, langue: Langue): string => { const min = String(m.getUTCMinutes()).padStart(2, '0'); return langue === 'wo' ? `${m.getUTCHours()}h${min}` : `${m.getUTCHours()}\u00a0h\u00a0${min}`; };

/** Il répond à toute heure : la même heure au début et à la fin, ou de minuit à minuit. */
export const touteHeure = (a: Pick<Accueil, 'heureDebut' | 'heureFin'>): boolean => a.heureDebut === a.heureFin || a.heureFin - a.heureDebut === 24;

/** Babacar répond-il maintenant ? L'heure de Dakar est l'heure universelle. */
export const repond = (a: Pick<Accueil, 'heureDebut' | 'heureFin'>, maintenant: Date = new Date()): boolean => {
  const h = maintenant.getUTCHours();
  return touteHeure(a) || (h >= a.heureDebut && h < a.heureFin);
};

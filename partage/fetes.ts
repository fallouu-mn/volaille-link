import type { Langue } from './metier.ts';
import { joursEntre } from './metier.ts';
import type { CodeFete, FetePublique } from './modeles.ts';
import { sansCouper } from './textes.ts';

type Bilingue = readonly [francais: string, wolof: string];
interface Modele {
  code: CodeFete;
  /** Dans une phrase de l'espace : « La Korité sera arrêtée. » */ nom: string; feminin?: boolean;
  /** La date dépend de la lune : « vers le… » tant que Babacar ne l'a pas confirmée, et une nouvelle date chaque année. */ lune?: boolean;
  /** Une ligne du grand titre par morceau. */ titre: readonly [francais: readonly string[], wolof: readonly string[]];
  texte: Bilingue;
}

/** Les ambiances de la maquette validée, dans l'ordre de Réglages. Babacar change le texte et la date, jamais le titre. « Autre fête » prend le nom qu'il écrit. Le wolof est à relire avec lui. */
export const FETES: readonly Modele[] = [
  { code: 'FIN_ANNEE', nom: 'La fin d’année', feminin: true, titre: [['Les fêtes', 'de fin d’année', 'approchent'], ['Xewi mujjug at mi', 'jege nañu']],
    texte: ['Pour deux, pour dix ou pour toute la famille : dites à Babacar combien il vous en faut, et pour quel jour.', 'Ngir ñaar, ngir fukk wala ngir njaboot gi gépp: waxal Babacar ñaata nga soxla, ak ban bés.'] },
  { code: 'KORITE', nom: 'La Korité', feminin: true, lune: true, titre: [['La Korité', 'approche'], ['Kori gi', 'jege na']],
    texte: ['Réservez vos poulets avant tout le monde. Babacar vous dit ce qui sera prêt, et quand.', 'Reserweel sa ginaar yi balaa ñépp. Babacar dina la wax li pare, ak kañ.'] },
  { code: 'TABASKI', nom: 'La Tabaski', feminin: true, lune: true, titre: [['La Tabaski', 'approche'], ['Tabaski bi', 'jege na']],
    texte: ['Pour les repas en famille avant et après la fête, pensez aussi aux poulets. Réservez tôt.', 'Ngir reeri njaboot gi, balaa ak ginaaw xew wi, xalaatal itam ginaar yi. Reserweel bu teel.'] },
  { code: 'MAGAL', nom: 'Le Grand Magal', lune: true, titre: [['Le Grand Magal', 'approche'], ['Màggal gu mag gi', 'jege na']],
    texte: ['Vous recevez beaucoup de monde ? Babacar vous aide à prévoir le bon nombre de poulets.', 'Dangay dalal nit ñu bari? Babacar dina la jàppale nga tànn limu ginaar yi baax.'] },
  { code: 'GAMOU', nom: 'Le Gamou', lune: true, titre: [['Le Gamou', 'approche'], ['Gàmmu gi', 'jege na']],
    texte: ['Pour bien recevoir vos invités, réservez vos poulets à l’avance avec Babacar.', 'Ngir dalal bu baax say gan, reserweel sa ginaar yi bu teel ak Babacar.'] },
  { code: 'ANNIVERSAIRE', nom: 'L’anniversaire', titre: [['Un anniversaire', 'à fêter ?'], ['Am nga bésu juddu', 'booy màggal?']],
    texte: ['Dites à Babacar le jour et le nombre d’invités. Il vous aide à choisir les poulets.', 'Waxal Babacar bés bi ak limu gan yi. Dina la jàppale nga tànn ginaar yi.'] },
  { code: 'AUTRE', nom: 'L’autre fête', feminin: true, titre: [[], []],
    texte: ['Dites à Babacar le jour et le nombre d’invités. Il vous aide à choisir les poulets.', 'Waxal Babacar bés bi ak limu gan yi. Dina la jàppale nga tànn ginaar yi.'] },
];
export const modeleFete = (code: CodeFete): Modele => FETES.find((f) => f.code === code)!;

type Nommee = Pick<FetePublique, 'code' | 'nomFr'>;
/** « La Korité », ou « La fête « Mariage » » quand Babacar a écrit le nom. */
export const nomFete = (f: Nommee): string => (f.code === 'AUTRE' && f.nomFr ? `La fête « ${f.nomFr} »` : modeleFete(f.code).nom);
/** « La Korité sera arrêtée. », « Le Gamou est arrêté. » */
export const accordFete = (f: Nommee, mot: string): string => mot + (modeleFete(f.code).feminin ? 'e' : '');

const DERNIER_JOUR = '-12-31';
/** La date à montrer : la fin d'année tombe le 31 décembre, chaque année. Les autres viennent de Babacar. */
export const jourDeFete = (code: CodeFete, jour: string | null, aujourdhui: string): string | null => (code === 'FIN_ANNEE' ? aujourdhui.slice(0, 4) + DERNIER_JOUR : code === 'ANNIVERSAIRE' ? null : jour);

/** Sur le site ? Le jour de la fête compte encore ; le lendemain, à l'heure de Dakar, elle s'arrête seule. */
export const enCours = (f: { active: boolean; jour: string | null }, aujourdhui: string): boolean => f.active && (!f.jour || f.jour >= aujourdhui);

/** Pourquoi cette fête ne peut pas être activée. Null : elle peut. */
export function empeche(f: { code: CodeFete; jour: string | null; nomFr: string | null }, aujourdhui: string): string | null {
  const jour = jourDeFete(f.code, f.jour, aujourdhui);
  if (f.code === 'AUTRE' && !f.nomFr) return 'Écrivez d’abord le nom de la fête.';
  if (!jour) return f.code === 'ANNIVERSAIRE' || f.code === 'AUTRE' ? null : 'Mettez d’abord la date de la fête.';
  return jour < aujourdhui ? 'Cette date est passée. Mettez d’abord la nouvelle date.' : null;
}

/** Ce qu'« Aujourd'hui » rappelle à Babacar. Rien ne change sur le site sans lui. `pasAvant` : il a touché « Plus tard », ou il a arrêté la fête. */
export function rappelFete(f: { code: CodeFete; jour: string | null; nomFr: string | null; active: boolean; rappelJours: number; pasAvant: string | null }, aujourdhui: string): 'APPROCHE' | 'PASSEE' | null {
  const jour = jourDeFete(f.code, f.jour, aujourdhui);
  if (!jour || enCours(f, aujourdhui) || (f.pasAvant && aujourdhui < f.pasAvant)) return null;
  // L'année suivante n'est jamais inventée : on lui demande la date.
  if (jour < aujourdhui) return modeleFete(f.code).lune ? 'PASSEE' : null;
  return !empeche(f, aujourdhui) && joursEntre(aujourdhui, jour) <= f.rappelJours ? 'APPROCHE' : null;
}

/** Le grand titre, ligne par ligne. Vide si « Autre fête » n'a pas de nom dans cette langue : la fête ne se montre alors pas. */
export function titreFete(f: Pick<FetePublique, 'code' | 'nomFr' | 'nomWo'>, langue: Langue): readonly string[] {
  if (f.code !== 'AUTRE') return modeleFete(f.code).titre[langue === 'wo' ? 1 : 0].map(sansCouper);
  const nom = langue === 'wo' ? f.nomWo : f.nomFr;
  return nom ? [sansCouper(nom)] : [];
}
export const texteFete = (f: Pick<FetePublique, 'code' | 'texteFr' | 'texteWo'>, langue: Langue): string => sansCouper((langue === 'wo' ? f.texteWo : f.texteFr) || modeleFete(f.code).texte[langue === 'wo' ? 1 : 0]);

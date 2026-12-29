import type { GenreClient, Occasion } from '../../../partage/modeles.ts';

/** Ce que le téléphone garde pour le client. Rien ne part au serveur, et tout s'efface d'un geste. */
export interface Client { nom: string; telephone: string; genre: GenreClient; lieu: string; date: string }
/** `offreId` null : une demande sans offre choisie, avec ou sans type. */
export interface Derniere { offreId: number | null; typeId: number | null; nomFr: string; nomWo: string; zone: string; quantite: number; pretACuire: boolean }
export interface Filtres { typeId: number | null; zone: string; quantite: number; /** Le rang dans `TRANCHES`, ou -1. */ poids: number }
/** Une demande commencée et pas envoyée. `cible` : l'offre, ou 0 pour une demande sans offre choisie. */
export interface Encours { cible: number; quantite: number; typeId: number | null; pret: boolean; occasion: Occasion | null }
interface Contenu { client: Client; derniere: Derniere; filtres: Filtres; encours: Encours }

export function lire<C extends keyof Contenu>(cle: C): Partial<Contenu[C]> | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(`vl-${cle}`) ?? 'null');
    return v && typeof v === 'object' ? v as Partial<Contenu[C]> : null;
  } catch { return null; }
}
export function garder<C extends keyof Contenu>(cle: C, valeur: Contenu[C]): void {
  try { localStorage.setItem(`vl-${cle}`, JSON.stringify(valeur)); } catch { /* téléphone sans mémoire : la commande marche quand même */ }
}
export function oublierEncours(): void {
  try { localStorage.removeItem('vl-encours'); } catch { /* rien n'était gardé */ }
}
/** Efface le nom, le numéro et la dernière commande. */
export function oublierClient(): void {
  try { for (const cle of ['client', 'derniere', 'encours']) localStorage.removeItem(`vl-${cle}`); } catch { /* rien n'était gardé */ }
}
/** La dernière commande, si elle est complète. */
export function derniereCommande(): Derniere | null {
  const d = lire('derniere');
  return d && typeof d.quantite === 'number' && d.quantite > 0 && typeof d.nomFr === 'string' ? { offreId: null, typeId: null, nomWo: d.nomFr, zone: '', pretACuire: false, ...d } as Derniere : null;
}

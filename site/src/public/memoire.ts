import type { GenreClient } from '../../../partage/modeles.ts';

/** Ce que le téléphone garde pour le client. Rien ne part au serveur, et tout s'efface d'un geste. */
export interface Client { nom: string; telephone: string; genre: GenreClient; lieu: string; date: string }
/** `offreId` null : une demande sans offre choisie, avec ou sans type. */
export interface Derniere { offreId: number | null; typeId: number | null; nomFr: string; nomWo: string; zone: string; quantite: number; pretACuire: boolean }
export interface Filtres { typeId: number | null; zone: string; quantite: number }
interface Contenu { client: Client; derniere: Derniere; filtres: Filtres }

export function lire<C extends keyof Contenu>(cle: C): Partial<Contenu[C]> | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(`vl-${cle}`) ?? 'null');
    return v && typeof v === 'object' ? v as Partial<Contenu[C]> : null;
  } catch { return null; }
}
export function garder<C extends keyof Contenu>(cle: C, valeur: Contenu[C]): void {
  try { localStorage.setItem(`vl-${cle}`, JSON.stringify(valeur)); } catch { /* téléphone sans mémoire : la commande marche quand même */ }
}
/** Efface le nom, le numéro et la dernière commande. */
export function oublierClient(): void {
  try { for (const cle of ['client', 'derniere']) localStorage.removeItem(`vl-${cle}`); } catch { /* rien n'était gardé */ }
}
/** La dernière commande, si elle est complète. */
export function derniereCommande(): Derniere | null {
  const d = lire('derniere');
  return d && typeof d.quantite === 'number' && d.quantite > 0 && typeof d.nomFr === 'string' ? { offreId: null, typeId: null, nomWo: d.nomFr, zone: '', pretACuire: false, ...d } as Derniere : null;
}

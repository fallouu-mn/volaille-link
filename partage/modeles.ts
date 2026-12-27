/** Ce que le serveur envoie au site public. Jamais de prix, jamais d'éleveur. */
export interface OffrePublique {
  id: number;
  typeId: number;
  nomFr: string;
  nomWo: string;
  zone: string;
  poids: string | null;
  stock: number;
  stockReference: number;
  photoUrl: string | null;
  photoIllustration: boolean;
  /** AAAA-MM-JJ pour un arrivage, sinon null. */
  disponibleLe: string | null;
  stockVerifieLe: string;
}

export type GenreClient = 'PARTICULIER' | 'RESTAURANT' | 'HOTEL' | 'TRAITEUR';

export interface NouvelleCommande {
  /** null pour une demande « Grande quantité ». */
  offreId: number | null;
  quantite: number;
  pretACuire: boolean;
  nom: string;
  telephone: string;
  genre: GenreClient;
  lieu: string;
  dateSouhaitee: string | null;
  langue: 'fr' | 'wo';
  /** Piège à robots : toujours vide pour un humain. */
  site: string;
}

export interface CommandeCreee {
  reference: string;
  message: string;
  lienWhatsApp: string;
}

/* Espace de Babacar : ces données ne sortent jamais vers le site public. */

export interface TypePoulet { id: number; nomFr: string; nomWo: string | null }

export interface SaisieEleveur { nom: string; zone: string; telephone?: string | null; adresse?: string | null; notes?: string | null; actif?: boolean }
export interface Eleveur extends Required<SaisieEleveur> {
  id: number;
  /** Poulets disponibles maintenant, sans les arrivages. */
  poulets: number;
}

export interface OffreEspace {
  id: number; typeId: number; nomType: string; eleveurId: number; nomEleveur: string; zone: string; eleveurActif: boolean; poids: string | null;
  stock: number; stockReference: number; prixEleveur: number; prixVente: number; photoUrl: string | null; photoIllustration: boolean; visible: boolean;
  /** Reste rempli tant que Babacar n'a pas confirmé l'arrivée. */
  disponibleLe: string | null;
  stockVerifieLe: string;
}
export interface NouvelleOffre {
  typeId: number; eleveurId: number; stock: number; prixEleveur: number; prixVente: number;
  poids?: string | null; photoUrl?: string | null; photoIllustration?: boolean; disponibleLe?: string | null;
}
export type ChangementOffre = Partial<Pick<OffreEspace, 'prixEleveur' | 'prixVente' | 'poids' | 'visible' | 'photoUrl' | 'photoIllustration'>> & { disponibleLe?: string };

/** Réponse à chaque changement. `action` sert à l'annuler pendant 30 secondes. */
export interface Fait { action: number | null }

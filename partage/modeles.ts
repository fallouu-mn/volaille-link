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

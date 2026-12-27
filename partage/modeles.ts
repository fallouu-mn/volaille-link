import type { Compte, Paiement, Part, Region, Statut } from './metier.ts';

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
  /** Un code au hasard par envoi : renvoyé après une coupure, il redonne la même commande. */
  cle: string;
  /** Piège à robots : toujours vide pour un humain. */
  site: string;
}

export interface CommandeCreee {
  reference: string;
  message: string;
  lienWhatsApp: string;
}

export interface NouvelleAttente { nom: string; telephone: string; langue: 'fr' | 'wo'; site: string }

/** Ce qui vient des réglages de Babacar. Une partie vide n'est pas montrée sur le site. */
export interface Accueil {
  /** Poulets disponibles maintenant, sans les arrivages. */
  disponibles: number;
  whatsapp: string; heureDebut: number; heureFin: number; seuilAvance: number; moyensPaiement: Moyen[];
  fete: { titreFr: string; titreWo: string | null; texteFr: string | null; texteWo: string | null } | null;
  vocalUrl: string | null; photoUrl: string | null;
  /** Les mots du client et son genre (« Restaurant »), jamais son nom. */
  avis: { id: number; texte: string; genre: GenreClient }[];
}

/* Espace de Babacar : ces données ne sortent jamais vers le site public. */

export interface TypePoulet { id: number; nomFr: string; nomWo: string | null }

export interface SaisieEleveur { nom: string; zone: string; telephone?: string | null; adresse?: string | null; notes?: string | null; actif?: boolean }
export interface Eleveur extends Required<SaisieEleveur> {
  id: number;
  /** Poulets disponibles maintenant, sans les arrivages. */
  poulets: number;
  exemple: boolean;
}

export interface OffreEspace {
  id: number; typeId: number; nomType: string; eleveurId: number; nomEleveur: string; zone: string; eleveurActif: boolean; poids: string | null;
  stock: number; stockReference: number; prixEleveur: number; prixVente: number; photoUrl: string | null; photoIllustration: boolean; visible: boolean;
  /** Reste rempli tant que Babacar n'a pas confirmé l'arrivée. */
  disponibleLe: string | null;
  stockVerifieLe: string;
  /** Ajoutée par « npm run demo » : jamais sur le site public, jamais dans une vraie commande. */
  exemple: boolean;
  /** Poulets déjà demandés sur cet arrivage et pas encore trouvés ailleurs. 0 pour une offre disponible. */
  demandes: number;
}
export interface NouvelleOffre {
  typeId: number; eleveurId: number; stock: number; prixEleveur: number; prixVente: number;
  poids?: string | null; photoUrl?: string | null; photoIllustration?: boolean; disponibleLe?: string | null;
}
export type ChangementOffre = Partial<Pick<OffreEspace, 'prixEleveur' | 'prixVente' | 'poids' | 'visible' | 'photoUrl' | 'photoIllustration'>> & { disponibleLe?: string };

/** Réponse à chaque changement. `action` sert à l'annuler pendant 30 secondes. */
export interface Fait { action: number | null }

export type Origine = 'SITE' | 'TELEPHONE' | 'VISITE';
export type Moyen = 'ESPECES' | 'WAVE' | 'ORANGE_MONEY' | 'MIXX' | 'CARTE' | 'CHEQUE';

/** Ce qu'il faut pour créer une commande, qu'elle vienne du site ou de Babacar. */
export interface SaisieCommande {
  /** L'offre choisie sur le site, sinon null. */
  offreId: number | null;
  /** null : le client n'a pas choisi de type. */
  typeId: number | null;
  quantite: number; pretACuire: boolean; nom: string; telephone: string; genre: GenreClient; lieu: string; dateSouhaitee: string | null; langue: 'fr' | 'wo';
}
export type AjoutCommande = Omit<SaisieCommande, 'offreId' | 'langue'> & { origine: Exclude<Origine, 'SITE'> };

export interface PartEspace extends Part { eleveurId: number; nomEleveur: string; zone: string; typeId: number; nomType: string }
export interface Somme { id: number; montant: number; nature: 'AVANCE' | 'SOLDE'; moyen: Moyen; recuLe: string; barreeLe: string | null; raison: string | null }
export interface CommandeEspace extends Compte, Paiement {
  id: number; reference: string; clientId: number;
  /** Le nom donné pour cette commande. `nomClient` est celui de sa fiche : ils peuvent être différents. */
  nom: string; nomClient: string;
  /** null : le client a demandé l'effacement de ses informations. */
  telephone: string | null; genre: GenreClient; origine: Origine; exemple: boolean;
  typeId: number | null; nomType: string | null; quantite: number; pretACuire: boolean; lieu: string; region: Region; dateSouhaitee: string | null;
  /** La date de l'arrivage réservé par le client, tant qu'il n'est pas confirmé. */
  arrivageLe: string | null;
  statut: Statut; prixVente: number | null; livraisonClient: number; livraisonOfferte: boolean; fraisTransport: number; seuilAvance: number;
  creeLe: string; confirmeeLe: string | null; livreeLe: string | null; annuleeLe: string | null; avanceRendueLe: string | null;
  /** Change à chaque modification : une action faite sur un écran dépassé est refusée. */
  version: number;
  parts: PartEspace[]; sommes: Somme[];
}
/** Une offre où Babacar peut prendre des poulets pour cette commande. */
export interface OffrePossible { offreId: number; typeId: number; nomType: string; nomEleveur: string; zone: string; stock: number; prixEleveur: number; prixVente: number }
export interface DetailCommande { commande: CommandeEspace; offres: OffrePossible[] }
export type ChangementCommande = Partial<Pick<CommandeEspace, 'quantite' | 'typeId' | 'pretACuire' | 'lieu' | 'region' | 'dateSouhaitee' | 'livraisonClient' | 'livraisonOfferte' | 'fraisTransport'>>
  & { prixVente?: number; parts?: { offreId: number; quantite: number }[] };
/** `probleme` : la somme est notée, mais la commande n'a pas pu être confirmée. */
export interface CommandeChangee extends Fait { commande: CommandeEspace; probleme: string | null }

export interface ListeCommandes { commandes: CommandeEspace[]; comptes: Record<Statut, number>; total: number }
export interface Aujourdhui {
  demandes: CommandeEspace[]; aLivrer: CommandeEspace[]; aRendre: CommandeEspace[];
  /** Avance reçue, mais il manque des poulets pour confirmer. */
  aConfirmer: CommandeEspace[];
  gagneCeMois: number; resteAEncaisser: number;
}
export interface Benefices {
  mois: string; gagne: number; poulets: number;
  /** Sur toutes les commandes livrées, quel que soit leur mois. */
  resteAEncaisser: number;
  parEleveur: { eleveurId: number; nom: string; zone: string; gagne: number }[]; commandes: CommandeEspace[];
}
export interface ClientEspace { id: number; nom: string; telephone: string | null; genre: GenreClient; commandes: number; poulets: number; lieu: string | null; exemple: boolean }
export interface Trouvailles { commandes: { id: number; nom: string; reference: string; statut: Statut }[]; clients: { id: number; nom: string; telephone: string | null }[]; eleveurs: { id: number; nom: string; zone: string }[] }

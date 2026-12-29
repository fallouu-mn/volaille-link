import type { Barre, Bilan, Bornes, Classement, Compte, Paiement, Part, Periode, Rang, Region, Statut } from './metier.ts';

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
  /** Quand Babacar l'a dit. Pour un arrivage : l'âge le jour où ils seront prêts. */
  ageSemaines: number | null;
  sexe: Sexe | null;
}
export type Sexe = 'COQ' | 'POULE';

export type GenreClient = 'PARTICULIER' | 'RESTAURANT' | 'HOTEL' | 'TRAITEUR';
export type Occasion = 'FAMILLE' | 'ANNIVERSAIRE' | 'BAPTEME' | 'MARIAGE' | 'PRO';

export interface NouvelleCommande {
  /** null pour une demande sans offre choisie, de 1 à 300 poulets et plus. */
  offreId: number | null;
  /** Le type voulu pour une demande sans offre choisie. null : « Babacar me conseille ». Avec une offre, le type est celui de l'offre. */
  typeId: number | null;
  quantite: number;
  pretACuire: boolean;
  /** Facultative : null si le client n'en a pas choisi, ou s'il l'a enlevée. */
  occasion: Occasion | null;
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
/** Un poulet que Babacar vend, comme le client le lit. */
export interface TypePublic { id: number; nomFr: string; nomWo: string; descriptionFr: string | null; descriptionWo: string | null; photoUrl: string | null; rare: boolean }
export interface Accueil {
  /** Poulets disponibles maintenant, sans les arrivages. */
  disponibles: number;
  whatsapp: string; heureDebut: number; heureFin: number; seuilAvance: number; moyensPaiement: Moyen[];
  /** Les types que Babacar vend, pour « Quel poulet ? ». */
  types: TypePublic[];
  /** La fête activée par Babacar. */ fete: FetePublique | null;
  /** Le message vocal ne va jamais sans son texte. `vocalTexteWo` null : ses mots en wolof manquent, le site montre le français et le dit. */
  vocalUrl: string | null; vocalTexteFr: string | null; vocalTexteWo: string | null;
  /** Années d'expérience, comptées depuis l'année donnée par Babacar. null : il ne l'a pas donnée. */
  experience: number | null;
  /** Babacar : son visage, au travail, en livraison. Une photo absente ne laisse aucune trace sur le site. */
  photoUrl: string | null; photoTravailUrl: string | null; photoLivraisonUrl: string | null;
  /** La même personne en tout petit, à côté de son message. */
  visageUrl: string | null;
  /** Trois au plus. Les mots du client, son genre (« Restaurant ») et sa zone. `nom` seulement s'il a donné un accord à part. */
  avis: { id: number; texte: string; genre: GenreClient; zone: string | null; nom: string | null }[];
}

/* Espace de Babacar : ces données ne sortent jamais vers le site public. */

export interface TypePoulet { id: number; nomFr: string; nomWo: string | null; descriptionFr: string | null; descriptionWo: string | null; photoUrl: string | null; rare: boolean; /** Caché du site, avec ses lots. Babacar le voit toujours. */ masque: boolean }
export type SaisieType = Pick<TypePoulet, 'nomFr'> & Partial<Omit<TypePoulet, 'id' | 'nomFr'>>;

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
  ageSemaines: number | null; sexe: Sexe | null;
  /** Pour Babacar seul : jamais sur le site. */
  note: string | null;
  /** Ajoutée par « npm run demo » : jamais sur le site public, jamais dans une vraie commande. */
  exemple: boolean;
  /** Poulets demandés sur cet arrivage, pas encore acceptés ni trouvés ailleurs. 0 pour une offre disponible. */
  demandes: number;
  /** Poulets déjà acceptés sur cet arrivage : ils sont gardés pour ces clients. `reservations` : le nombre de ces commandes. */
  gardes: number; reservations: number;
  /** Quand Babacar a compté les poulets arrivés. Avec `disponibleLe` encore rempli, il reste des réservations à régler. */
  compteLe: string | null;
  /** Annoncés avant l'arrivée, et vraiment arrivés. */
  prevus: number | null; arrives: number | null;
  /** Clients qui ont demandé « Prévenez-moi » et n'ont pas encore été prévenus. `enVente` : le site propose ces poulets maintenant. */
  attentes: number; enVente: boolean;
}
/** Avant de supprimer : ce qui va se passer, en une phrase simple. `commandes` : celles à finir d'abord, quand ce n'est pas possible. */
export interface AvantSuppression { possible: boolean; phrase: string; commandes: { id: number; reference: string; nom: string }[] }
/** Ce qui sera effacé pour un client, et ce qui reste. */
export interface AEffacer {
  numero: string;
  /** Tous les noms donnés avec ce numéro. */
  noms: string[]; lieux: string[];
  commandes: string[]; attentes: number;
  /** Ses avis restent sans son nom, sauf si Babacar choisit de les supprimer aussi. `memeNom` : avis ajouté sans commande, au même nom. Il n'est peut-être pas de lui. */
  avis: { id: number; texte: string; memeNom: boolean }[];
  /** Ce qui empêche d'effacer, en phrases simples. Vide : on peut. */
  empechements: string[];
}
/** `commandeId` null : un ancien client, sans commande sur le site. `nomClient` reste dans l'espace. */
export interface AvisEspace { id: number; commandeId: number | null; reference: string | null; texte: string; genre: GenreClient; zone: string | null; nom: string | null; nomClient: string | null; publie: boolean; accord: boolean; accordLe: string | null; accordNom: boolean; accordNomLe: string | null; recuLe: string; /** Les premiers mots, si Babacar a corrigé le texte depuis. */ textePremier: string | null; modifieLe: string | null }
export interface AvisADemander { commandeId: number; reference: string; nom: string; genre: GenreClient; telephone: string; quantite: number; region: 'DAKAR' | 'AUTRE_REGION'; livreeLe: string; demandeLe: string | null; message: string }
export interface LesAvis { avis: AvisEspace[]; aDemander: AvisADemander[] }
export interface NouvelAvis { commandeId: number | null; genre: GenreClient; zone: string; nom: string | null; texte: string; /** Sans cet accord, l'avis est gardé sans être publié. */ accord: boolean; accordNom: boolean }
/** `accordTexte` : obligatoire quand le texte change. Faux : l'avis quitte le site jusqu'à l'accord du client. */
export type ChangementAvis = Partial<Pick<AvisEspace, 'accord' | 'publie' | 'accordNom' | 'texte' | 'genre' | 'nom'>> & { zone?: string; accordTexte?: boolean };
/** Un « Prévenez-moi », avec le message prêt dans la langue du client. */
export interface ClientAPrevenir { id: number; nom: string; telephone: string; langue: 'fr' | 'wo'; demandeLe: string; prevenuLe: string | null; message: string }
export interface NouvelleOffre {
  typeId: number; eleveurId: number; stock: number; prixEleveur: number; prixVente: number;
  poids?: string | null; photoUrl?: string | null; photoIllustration?: boolean; disponibleLe?: string | null;
}
export type ChangementOffre = Partial<Pick<OffreEspace, 'prixEleveur' | 'prixVente' | 'poids' | 'visible' | 'photoUrl' | 'photoIllustration' | 'ageSemaines' | 'sexe' | 'note'>> & { disponibleLe?: string; /** En grammes, toujours les deux ensemble. `null` deux fois : le poids n'est pas connu. */ poidsMin?: number | null; poidsMax?: number | null };

/** Des poulets du même éleveur, du même type et du même poids. `typeId` null : le nouveau poulet créé avec cet ajout. Poids en grammes. */
export interface NouveauLot {
  typeId: number | null; /** En grammes. `null` deux fois : Babacar ne connaît pas le poids. */ poidsMin: number | null; poidsMax: number | null; stock: number; prixEleveur: number; prixVente: number; disponibleLe: string | null;
  ageSemaines: number | null; sexe: Sexe | null; note: string | null; photoUrl: string | null; photoIllustration: boolean;
}
/** « Ajouter des poulets » : tout est enregistré ensemble, ou rien. `eleveurId` null : `eleveur` est créé avec. `cle` : le même envoi reçu deux fois n'ajoute rien de plus. */
export interface AjoutLots { cle: string; eleveurId: number | null; eleveur?: SaisieEleveur; type?: SaisieType; lots: NouveauLot[] }
export interface LotsAjoutes extends Fait { offres: OffreEspace[] }

/** Ce que Babacar change dans Réglages. */
export type Reglages = Pick<Accueil, 'whatsapp' | 'heureDebut' | 'heureFin' | 'seuilAvance' | 'moyensPaiement'> & { /** « 07:30 », heure de Dakar. */ rappelA: string };
/** `adresseSite` : la vraie adresse du site, « https://… », ou rien tant qu'il n'en a pas. Elle se règle sur le serveur, pas ici. */
export type ReglagesEspace = Reglages & { adresseSite: string | null; /** La clé publique des notifications, ou rien si elles ne sont pas réglées sur le serveur. */ cleNotifications: string | null };

/** Ce qu'un téléphone donne pour recevoir des notifications : l'adresse de son service, et ses deux clés. */
export interface AbonnementTelephone { adresse: string; cle: string; secret: string }
/** Combien d'appareils reçoivent les notifications. */
export interface EtatNotifications { appareils: number }

/** Ce que Babacar montre de lui sur le site. `depuis` : l'année de ses débuts. */
export interface SurBabacar { photoUrl: string | null; photoTravailUrl: string | null; photoLivraisonUrl: string | null; vocal: { url: string; texteFr: string; texteWo: string } | null; depuis: number | null }
export type ChangementBabacar = Partial<SurBabacar>;
/** Une fête mise en avant sur l'accueil, du premier au dernier jour compris (« AAAA-MM-JJ »). Sans titre en wolof, elle n'apparaît pas en wolof. */
export type CodeFete = 'FIN_ANNEE' | 'KORITE' | 'TABASKI' | 'MAGAL' | 'GAMOU' | 'ANNIVERSAIRE' | 'AUTRE';
/** Ce que le site reçoit. Le nom sert seulement à « Autre fête ». Un texte vide : le texte proposé. Sans `confirmee`, la date dépend encore de la lune. */
export interface FetePublique { code: CodeFete; nomFr: string | null; nomWo: string | null; texteFr: string | null; texteWo: string | null; jour: string | null; confirmee: boolean }
export interface FeteEspace extends FetePublique { active: boolean; rappelJours: number }
export type ChangementFete = Partial<Omit<FeteEspace, 'code' | 'active'>>;
/** « La Korité approche. L'activer ? », ou une date passée à remplacer par celle de l'année suivante. */
export interface RappelFete { code: CodeFete; nomFr: string | null; jour: string; quoi: 'APPROCHE' | 'PASSEE' }

/** Réponse à chaque changement. `action` sert à l'annuler pendant 30 secondes. */
export interface Fait { action: number | null }

/** « Ils sont arrivés » : ce qui a été confirmé tout seul, et ce qui attend une décision de Babacar. */
export interface Arrivee extends Fait { offre: OffreEspace; confirmees: number; aDecider: number }
/** Les clients d'un arrivage. `reservations` : acceptées, leurs poulets sont gardés. `demandes` : pas encore acceptées. */
export interface ReservationsArrivage { offre: OffreEspace; reservations: CommandeEspace[]; demandes: CommandeEspace[] }

export type Origine = 'SITE' | 'TELEPHONE' | 'VISITE';
export type Moyen = 'ESPECES' | 'WAVE' | 'ORANGE_MONEY' | 'MIXX' | 'CARTE' | 'CHEQUE';

/** Ce qu'il faut pour créer une commande, qu'elle vienne du site ou de Babacar. */
export interface SaisieCommande {
  /** L'offre choisie sur le site, sinon null. */
  offreId: number | null;
  /** null : le client n'a pas choisi de type. */
  typeId: number | null;
  quantite: number; pretACuire: boolean; nom: string; telephone: string; genre: GenreClient; lieu: string; dateSouhaitee: string | null; langue: 'fr' | 'wo';
  /** Choisie sur le site seulement. */
  occasion?: Occasion | null;
}
export type AjoutCommande = Omit<SaisieCommande, 'offreId' | 'langue' | 'occasion'> & { origine: Exclude<Origine, 'SITE'> };

export interface PartEspace extends Part { eleveurId: number; nomEleveur: string; zone: string; typeId: number; nomType: string; poids: string | null }
export interface Somme { id: number; montant: number; nature: 'AVANCE' | 'SOLDE'; moyen: Moyen; recuLe: string; barreeLe: string | null; raison: string | null }
/** « C'est réglé » : l'argent rendu au client, ou gardé d'accord avec lui. */
export interface Reglement { id: number; montant: number; note: string | null; faitLe: string }
export interface CommandeEspace extends Compte, Paiement {
  id: number; reference: string; clientId: number;
  /** Le nom donné pour cette commande. `nomClient` est celui de sa fiche : ils peuvent être différents. */
  nom: string; nomClient: string;
  /** null : le client a demandé l'effacement de ses informations. */
  telephone: string | null; genre: GenreClient; origine: Origine; exemple: boolean;
  typeId: number | null; nomType: string | null; /** Celui du lot choisi par le client. */ poids: string | null; quantite: number; pretACuire: boolean; occasion: Occasion | null; lieu: string; region: Region; dateSouhaitee: string | null;
  /** La date de l'arrivage réservé par le client, tant qu'il n'est pas confirmé. */
  arrivageLe: string | null;
  statut: Statut; prixVente: number | null; livraisonClient: number; livraisonOfferte: boolean; fraisTransport: number; seuilAvance: number;
  creeLe: string; confirmeeLe: string | null; livreeLe: string | null; annuleeLe: string | null;
  /** L'arrivage qui garde les poulets de cette commande, sinon null. */
  reserveeSurId: number | null;
  /** Change à chaque modification : une action faite sur un écran dépassé est refusée. */
  version: number;
  parts: PartEspace[]; sommes: Somme[]; reglements: Reglement[];
}
/** Une offre où Babacar peut prendre des poulets pour cette commande. */
export interface OffrePossible { offreId: number; typeId: number; nomType: string; poids: string | null; nomEleveur: string; zone: string; stock: number; prixEleveur: number; prixVente: number }
/** `arrivage` : celui que le client a choisi, tant qu'il n'est pas réglé. Lui seul peut garder ses poulets. */
export interface DetailCommande { commande: CommandeEspace; offres: OffrePossible[]; arrivage: OffreEspace | null }
export type ChangementCommande = Partial<Pick<CommandeEspace, 'quantite' | 'typeId' | 'pretACuire' | 'lieu' | 'region' | 'dateSouhaitee' | 'livraisonClient' | 'livraisonOfferte' | 'fraisTransport'>>
  & { prixVente?: number; parts?: { offreId: number; quantite: number }[] };
/** `probleme` : la somme est notée, mais la commande n'a pas pu être confirmée. */
export interface CommandeChangee extends Fait { commande: CommandeEspace; probleme: string | null }

export interface ListeCommandes { commandes: CommandeEspace[]; comptes: Record<Statut, number>; total: number }
export interface Aujourdhui {
  demandes: CommandeEspace[]; aLivrer: CommandeEspace[];
  /** Les fêtes à activer ou à dater, la plus proche d'abord. */ fetes: RappelFete[]; /** Celle qui est sur le site. */ feteActive: Pick<FetePublique, 'code' | 'nomFr'> | null;
  /** Annulées avec de l'argent reçu, ou payées plus que leur nouveau total. */
  aRegler: CommandeEspace[];
  /** Réservées, attendues aujourd'hui ou avant, mais leurs poulets ne sont pas encore arrivés. */
  enAttente: CommandeEspace[];
  /** Avance reçue, mais il manque des poulets pour confirmer. */
  aConfirmer: CommandeEspace[];
  gagneCeMois: number; pouletsCeMois: number;
  /** Les 7 derniers jours, aujourd'hui compris, et ce que les 7 jours d'avant ont rapporté. */
  semaine: Barre[]; gagneAvant: number;
  /** Sur toutes les commandes livrées. */
  resteAEncaisser: number; dettes: Dette[];
  /** Retirés du stock pour une commande confirmée, pas encore livrés. */
  reserves: { typeId: number; nomType: string; quantite: number }[];
}
/** Une commande livrée et pas encore payée en entier. `message` : le rappel poli, prêt à envoyer. */
export interface Dette { id: number; nom: string; telephone: string | null; reste: number; livreeLe: string; message: string }
/** Une ligne de « Commandes comptées » et du fichier pour Excel. */
export interface CommandeComptee { id: number; reference: string; jour: string; nom: string; nomType: string; quantite: number; vente: number; eleveurs: number; transport: number; gagne: number }
export interface Benefices {
  periode: Periode; bornes: Bornes; bilan: Bilan;
  /** Rien n'a été livré avant ce jour : inutile de reculer plus loin. null : aucune livraison. */
  premiere: string | null;
  avant: Bornes & { memesJours: boolean; gagne: number };
  /** Un jour seul montre toute sa semaine. */
  barres: Barre[]; classement: Record<Classement, Rang[]>;
  /** L'argent vraiment reçu pendant la période, avances comprises, sans les sommes barrées. */
  recu: { moyen: Moyen; montant: number }[];
  /** Sur toutes les commandes livrées, quelle que soit la période. */
  resteAEncaisser: number; dettes: Dette[];
  /** De la plus récente à la plus ancienne. */
  commandes: CommandeComptee[];
}
/** `effaces` : combien de clients ont été effacés. Ils ne sont plus dans la liste, leurs commandes restent dans les comptes. */
export interface LesClients { clients: ClientEspace[]; effaces: number }
export interface ClientEspace { id: number; nom: string; telephone: string; genre: GenreClient; commandes: number; poulets: number; lieu: string | null; exemple: boolean }
export interface Trouvailles { commandes: { id: number; nom: string; reference: string; statut: Statut }[]; clients: { id: number; nom: string; telephone: string }[]; eleveurs: { id: number; nom: string; zone: string }[] }

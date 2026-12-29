/** Règles de Volaille Link, partagées par le site et le serveur. Montants en francs CFA, toujours entiers. */

export const STATUTS = ['NOUVELLE', 'AVANCE_ATTENDUE', 'RESERVEE', 'CONFIRMEE', 'LIVREE', 'TERMINEE', 'ANNULEE'] as const;
export type Statut = (typeof STATUTS)[number];
export const NOMS_STATUT: Record<Statut, string> = { NOUVELLE: 'Nouvelle', AVANCE_ATTENDUE: 'Avance attendue', RESERVEE: 'Réservée', CONFIRMEE: 'Confirmée', LIVREE: 'Livrée', TERMINEE: 'Terminée', ANNULEE: 'Annulée' };

const SUIVANTS: Record<Statut, readonly Statut[]> = {
  NOUVELLE: ['AVANCE_ATTENDUE', 'RESERVEE', 'CONFIRMEE', 'ANNULEE'],
  // Retour à NOUVELLE : pour la corriger, et seulement si aucune somme n'est reçue.
  AVANCE_ATTENDUE: ['RESERVEE', 'CONFIRMEE', 'ANNULEE', 'NOUVELLE'],
  // Gardée sur un arrivage, le stock n'a pas bougé. Retour à AVANCE_ATTENDUE : une somme barrée, l'avance n'est plus complète.
  RESERVEE: ['CONFIRMEE', 'AVANCE_ATTENDUE', 'ANNULEE', 'NOUVELLE'],
  CONFIRMEE: ['LIVREE', 'ANNULEE'],
  LIVREE: ['TERMINEE'],
  // Retour à LIVREE : une somme a été barrée et il manque de l'argent. Le stock ne bouge pas.
  TERMINEE: ['LIVREE'],
  ANNULEE: [],
};
export const peutPasserA = (de: Statut, vers: Statut): boolean => SUIVANTS[de].includes(vers);
/** Vrai si les poulets de la commande ont été retirés du stock. */
export const stockRetire = (s: Statut): boolean => s === 'CONFIRMEE' || s === 'LIVREE' || s === 'TERMINEE';

export interface Part { offreId: number; quantite: number; prixEleveur: number }
export interface Commande {
  quantite: number; prixVente: number; livraisonClient: number; fraisTransport: number; parts: readonly Part[]; seuilAvance: number;
}
export interface Compte {
  total: number; coutEleveurs: number;
  /** Ce que Babacar gagne vraiment, transport déduit. Peut être négatif. */
  marge: number;
  /** La moitié du total, arrondie au franc supérieur, ou 0 sous le seuil. */
  avance: number; quantiteRepartie: number; repartitionComplete: boolean;
}

const entier = (n: number, min: number, nom: string): void => {
  if (!Number.isSafeInteger(n) || n < min) throw new RangeError(`${nom} : nombre entier à partir de ${min}`);
};

export function calculer(c: Commande): Compte {
  entier(c.quantite, 1, 'Quantité');
  entier(c.prixVente, 0, 'Prix de vente');
  entier(c.livraisonClient, 0, 'Livraison');
  entier(c.fraisTransport, 0, 'Transport');
  entier(c.seuilAvance, 1, 'Seuil');
  let coutEleveurs = 0;
  let quantiteRepartie = 0;
  for (const p of c.parts) {
    entier(p.quantite, 1, 'Part');
    entier(p.prixEleveur, 0, 'Prix éleveur');
    coutEleveurs += p.quantite * p.prixEleveur;
    quantiteRepartie += p.quantite;
  }
  const total = c.prixVente * c.quantite + c.livraisonClient;
  return {
    total, coutEleveurs, marge: total - coutEleveurs - c.fraisTransport,
    avance: c.quantite >= c.seuilAvance ? Math.ceil(total / 2) : 0,
    quantiteRepartie, repartitionComplete: quantiteRepartie === c.quantite,
  };
}

export interface StockEleveur { offreId: number; typeId: number; disponible: number; prixEleveur: number }

/** Le type demandé d'abord, puis le moins cher. Peut rester incomplet si le stock ne suffit pas. */
export function repartir(quantite: number, typeVoulu: number, stocks: readonly StockEleveur[]): Part[] {
  const parts: Part[] = [];
  let reste = quantite;
  const tri = stocks.filter((s) => s.disponible > 0).sort((a, b) =>
    Number(b.typeId === typeVoulu) - Number(a.typeId === typeVoulu) || a.prixEleveur - b.prixEleveur || a.offreId - b.offreId);
  for (const s of tri) {
    if (reste === 0) break;
    const pris = Math.min(reste, s.disponible);
    parts.push({ offreId: s.offreId, quantite: pris, prixEleveur: s.prixEleveur });
    reste -= pris;
  }
  return parts;
}

/**
 * La part de chaque éleveur dans le bénéfice d'une commande, selon le nombre de poulets.
 * Les francs qui restent vont aux premières parts : la somme est toujours exactement la marge.
 */
export function partagerMarge(marge: number, parts: readonly Part[]): number[] {
  const total = parts.reduce((t, p) => t + p.quantite, 0);
  const signe = marge < 0 ? -1 : 1, positif = Math.abs(marge);
  const l = parts.map((p) => Math.floor((positif * p.quantite) / total));
  let reste = positif - l.reduce((t, n) => t + n, 0);
  return l.map((n) => signe * (reste-- > 0 ? n + 1 : n) || 0);
}

export interface Paiement {
  /** Ce qui est vraiment reçu : les sommes barrées ne comptent pas. */
  recu: number;
  /** Ce que le client doit encore. 0 pour une commande annulée. */
  reste: number;
  /** Ce qui manque pour que l'avance soit complète. */
  avanceManquante: number;
  /** « À régler avec le client » : tout l'argent d'une commande annulée, ou ce qui dépasse le total après une réduction. */
  aRegler: number;
}
/** `regle` : ce qui est déjà réglé avec le client. Cet argent ne compte plus pour la commande. */
export function suivrePaiement(compte: Pick<Compte, 'total' | 'avance'>, statut: Statut, sommes: readonly { montant: number; barree: boolean }[], regle: number): Paiement {
  const recu = sommes.reduce((t, s) => (s.barree ? t : t + s.montant), 0), garde = recu - regle;
  if (statut === 'ANNULEE') return { recu, reste: 0, avanceManquante: 0, aRegler: Math.max(0, garde) };
  return { recu, reste: Math.max(0, compte.total - garde), avanceManquante: Math.max(0, compte.avance - garde), aRegler: Math.max(0, garde - compte.total) };
}

/** Combien de poulets peuvent encore être réservés sur un arrivage. */
export const resteAReserver = (annonces: number, gardes: number): number => Math.max(0, annonces - gardes);

export type Region = 'DAKAR' | 'AUTRE_REGION';
const simplifier = (s: string): string =>
  s.toLowerCase().replaceAll('œ', 'oe').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
const LIEUX_DAKAR = ['dakar', 'pikine', 'guediawaye', 'rufisque', 'keur massar', 'almadies', 'ngor', 'yoff', 'ouakam', 'mermoz',
  'sacre coeur', 'fann', 'point e', 'plateau', 'medina', 'liberte', 'parcelles', 'hann', 'thiaroye', 'yeumbeul', 'malika', 'mbao',
  'bargny', 'diamniadio', 'sangalkam', 'sebikotane', 'bambilor', 'patte d oie', 'dieuppeul', 'castors', 'sicap', 'colobane',
  'gueule tapee', 'biscuiterie', 'camberene', 'maristes', 'hlm', 'ouest foire', 'nord foire', 'sud foire', 'sipres', 'scat urbam',
  'grand medine', 'niary tally', 'cite keur gorgui', 'amitie', 'keur mbaye fall', 'jaxaay', 'keur ndiaye lo', 'lac rose', 'yene', 'toubab dialaw'];
const AILLEURS = ['thies', 'mbour', 'saly', 'joal', 'tivaouane', 'saint louis', 'st louis', 'richard toll', 'kaolack', 'ziguinchor', 'touba', 'mbacke', 'diourbel',
  'louga', 'tambacounda', 'kolda', 'fatick', 'kaffrine', 'matam', 'kedougou', 'sedhiou'];
/** Gratuit dans toute la région de Dakar, payant ailleurs. Babacar peut corriger à la main. */
export const devinerRegion = (lieu: string): Region => {
  const net = ` ${simplifier(lieu)} `.replace(' tivaouane peulh ', ' keur massar ');
  const cite = (liste: readonly string[]): boolean => liste.some((l) => net.includes(` ${l} `));
  // « HLM, Thiès » ou « Médina Baye, Kaolack » : le nom de la ville passe avant celui du quartier.
  return net.includes(' dakar ') || (cite(LIEUX_DAKAR) && !cite(AILLEURS)) ? 'DAKAR' : 'AUTRE_REGION';
};

/** Un mobile sénégalais sous la forme +221771234567, ou null. */
export function normaliserNumero(saisi: string): string | null {
  const n = saisi.replace(/[\s.()-]/g, '').replace(/^(\+|00)?221(?=\d{9}$)/, '');
  return /^7\d{8}$/.test(n) ? `+221${n}` : null;
}

// Les pays d'où écrivent souvent les clients et où le 0 du début disparaît après l'indicatif : +33 06… est +33 6…
const ZERO_EN_TROP = /^(33|32|31|41|44|49|212|213|27)0+/;

/**
 * Le numéro d'un client sous une seule forme, ou null : mobile (7…) ou fixe (33…) sénégalais, ou numéro étranger écrit avec + ou 00.
 * Sans indicatif, un numéro est sénégalais. C'est cette forme qui reconnaît un client : le même numéro écrit autrement ne crée pas de doublon.
 * La connexion de Babacar garde `normaliserNumero`.
 */
export function normaliserNumeroClient(saisi: string): string | null {
  // Un numéro copié depuis un contact peut contenir des tirets spéciaux et des signes invisibles.
  const n = saisi.replace(/\(0\)/g, '').replace(/[\s.()/\-\u2010-\u2015\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g, '');
  const etranger = /^(?:\+|00)([1-9]\d*)$/.exec(n)?.[1];
  if (etranger && !etranger.startsWith('221')) {
    const net = etranger.replace(ZERO_EN_TROP, '$1');
    return /^\d{8,15}$/.test(net) ? `+${net}` : null;
  }
  const local = (etranger ?? n).replace(/^221(?=\d{9}$)/, '');
  return /^(7\d{8}|33\d{7})$/.test(local) ? `+221${local}` : null;
}
/** Un fixe sénégalais : WhatsApp n'y est en général pas. */
export const estFixe = (numero: string): boolean => /^\+22133\d{7}$/.test(numero);

/** Hors de Dakar, Babacar met un montant ou choisit « Offerte ». Sans choix, le message dirait « gratuite » par erreur. */
export const livraisonDecidee = (region: Region, livraisonClient: number, offerte: boolean): boolean => region === 'DAKAR' || livraisonClient > 0 || offerte;

/** Ce qui manque avant de donner le prix au client, en une phrase, ou null si tout est prêt. */
export function manquePourPrix(c: { prixVente: number | null; region: Region; livraisonClient: number; livraisonOfferte: boolean }): string | null {
  if (!c.prixVente) return 'Mettez le prix par poulet.';
  return livraisonDecidee(c.region, c.livraisonClient, c.livraisonOfferte) ? null : 'Mettez le montant de la livraison, ou choisissez « Offerte ».';
}
export const poulets = (n: number): string => `${n} poulet${n > 1 ? 's' : ''}`;
/** « vivant » pour un seul poulet, « vivants » pour plusieurs. Le wolof garde la même forme. */
export const etatPoulets = (quantite: number, pretACuire: boolean, langue: Langue = 'fr'): string =>
  langue === 'wo' ? (pretACuire ? 'pare ngir togg' : 'buy dund') : quantite > 1 ? (pretACuire ? 'prêts à cuire' : 'vivants') : pretACuire ? 'prêt à cuire' : 'vivant';
/** L'état de la répartition, en une phrase. */
export const phraseRepartition = (quantite: number, repartie: number): string =>
  repartie === quantite ? `${poulets(quantite)} chez vos éleveurs, c’est bon` : repartie < quantite ? `Il manque ${poulets(quantite - repartie)}` : `${poulets(repartie - quantite)} en trop`;

/** 1210000 devient « 1 210 000 F ». */
export const francs = (n: number): string => `${String(n).replace(/\B(?=(\d{3})+$)/g, ' ')} F`;

/** Le jour à Dakar, « AAAA-MM-JJ ». Dakar est à l'heure universelle toute l'année. */
export const jourDakar = (quand: Date = new Date()): string => quand.toISOString().slice(0, 10);
/** Les années d'expérience, comptées depuis l'année des débuts. */
export const ansDepuis = (annee: number, quand: Date = new Date()): number => Math.max(1, Number(jourDakar(quand).slice(0, 4)) - annee);

/**
 * Où en est une offre dans l'espace de Babacar.
 * Un arrivage dont la date est là reste ARRIVEE_A_CONFIRMER : il ne devient jamais disponible tout seul.
 */
export type EtatOffre = 'DISPONIBLE' | 'A_VERIFIER' | 'ARRIVAGE' | 'ARRIVEE_A_CONFIRMER';
export function etatOffre(disponibleLe: string | null, stockVerifieLe: string, maintenant: Date = new Date()): { etat: EtatOffre; joursSansVerifier: number } {
  const aujourdhui = jourDakar(maintenant);
  const joursSansVerifier = Math.max(0, Math.round((Date.parse(aujourdhui) - Date.parse(jourDakar(new Date(stockVerifieLe)))) / 86_400_000));
  if (disponibleLe) return { etat: disponibleLe > aujourdhui ? 'ARRIVAGE' : 'ARRIVEE_A_CONFIRMER', joursSansVerifier };
  return { etat: joursSansVerifier ? 'A_VERIFIER' : 'DISPONIBLE', joursSansVerifier };
}

/** Les stocks que Babacar regarde le matin : pas vérifiés aujourd'hui, ou un arrivage prévu et pas encore compté. */
export const aVerifier = (o: { disponibleLe: string | null; stockVerifieLe: string; compteLe: string | null; stock: number }, maintenant: Date = new Date()): boolean => {
  const { etat } = etatOffre(o.disponibleLe, o.stockVerifieLe, maintenant);
  return (etat === 'ARRIVEE_A_CONFIRMER' && !o.compteLe) || (etat === 'A_VERIFIER' && o.stock > 0);
};

export type Langue = 'fr' | 'wo';
export interface Demande {
  reference: string; quantite: number; type: string | null; pretACuire: boolean; zone: string | null; nom: string; telephone: string;
  /** « Restaurant », dans la langue du client. */
  genre: string;
  /** La date de l'arrivage réservé, sinon null. */
  arrivage: string | null;
  /** Une demande sans offre choisie : le type et la date peuvent manquer, le message le dit. */
  libre: boolean;
  /** « anniversaire », dans la langue du client. null : il n'en a pas choisi. */
  occasion: string | null;
  lieu: string; region: Region; date: string | null; avance: boolean;
}

/** Message du client. Il ne contient jamais de prix ni de nom d'éleveur. */
export function messageClient(d: Demande, langue: Langue): string {
  const m = (fr: string, wo: string): string => (langue === 'wo' ? wo : fr);
  const jour = (j: string): string => j.split('-').reverse().join('/');
  const quoi = d.type ? `${d.quantite} × ${d.type}` : m(poulets(d.quantite), `${d.quantite} ginaar`);
  return [
    m('Bonjour Babacar, je souhaite commander sur Volaille Link.', 'Salaamaalekum Babacar, bëgg naa komaande ci Volaille Link.'), '',
    `${m('Demande', 'Laaj')} : ${d.reference}`,
    `${m('Produit', 'Ginaar')} : ${quoi}, ${etatPoulets(d.quantite, d.pretACuire, langue)}`,
    d.libre && !d.type && m('Type : conseillez-moi', 'Xeetu ginaar : digal ma'),
    d.occasion && `${m('Occasion', 'Ngir')} : ${d.occasion}`,
    d.zone && `${m('Zone de l’éleveur', 'Barab')} : ${d.zone}`,
    d.arrivage && `${m('Arrivage du', 'Ginaar yi di ñëw')} : ${jour(d.arrivage)}`,
    `${m('Nom', 'Tur')} : ${d.nom} (${d.genre.toLowerCase()})`, `Tel : ${d.telephone}`,
    `${m('Livraison', 'Yóbbu')} : ${d.lieu} (${d.region === 'DAKAR' ? m('gratuite', 'amul fay') : m('payante', 'dañuy fay')})`,
    d.date ? `${m('Date', 'Kañ')} : ${jour(d.date)}` : d.libre && m('Date : à voir ensemble', 'Kañ : dinanu ko waxtaan'),
    d.avance && m('J’ai noté que la moitié du prix est à verser d’avance.', 'Xam naa ne dinaa jiital genn-wàllu njëg li.'), '',
    m('Quel est votre prix ?', 'Ñaata la ?'),
  ].filter((x): x is string => typeof x === 'string').join('\n');
}

export function messagePrix(reference: string, type: string | null, pretACuire: boolean, lieu: string, c: Commande): string {
  const k = calculer(c);
  return [
    `Bonjour, voici le prix de votre demande ${reference}.`, '',
    `${type ? `${c.quantite} × ${type}` : poulets(c.quantite)}, ${etatPoulets(c.quantite, pretACuire)} : ${francs(c.prixVente * c.quantite)}`,
    `Livraison à ${lieu} : ${c.livraisonClient === 0 ? 'gratuite' : francs(c.livraisonClient)}`, `Total : ${francs(k.total)}`, '',
    ...(k.avance ? [`Avance à verser : ${francs(k.avance)}`, `Reste à payer après la livraison : ${francs(k.total - k.avance)}`]
      : ['Vous payez après la livraison.']), '', 'Vous confirmez ?',
  ].join('\n');
}

/** L'arrivage a changé de date : Babacar prévient chaque client. */
export const messageNouvelleDate = (reference: string, quantite: number, date: string): string =>
  `Bonjour, l’arrivage de votre commande ${reference} (${poulets(quantite)}) a changé de date. Vos poulets sont maintenant prévus le ${date.split('-').reverse().join('/')}. Est-ce que cela vous convient ?`;

/** Les poulets attendus sont de nouveau en vente. Ni prix, ni nom d'éleveur. `arrivage` : la date, s'ils sont à réserver. */
export function messageRetour(nom: string, type: string, zone: string, arrivage: string | null, langue: Langue): string {
  const jour = arrivage?.split('-').reverse().join('/');
  if (langue === 'wo') return `Salaamaalekum ${nom}, man la, Babacar bu Volaille Link. ${jour ? `Mën nga reserweeti ginaar yi nga doon xaar : ${type}, ${zone}, dinañu pare ${jour}` : `Ginaar yi nga doon xaar dellusi nañu : ${type}, ${zone}`}. Ñaata nga bëgg ?`;
  return `Bonjour ${nom}, c’est Babacar de Volaille Link. ${jour ? `Vous pouvez de nouveau réserver les poulets que vous attendiez : ${type}, ${zone}, prêts le ${jour}` : `Les poulets que vous attendiez sont de retour : ${type}, ${zone}`}. Combien en voulez-vous ?`;
}

/** Après la livraison. Le client reste libre : rien n'est affiché sans son accord. */
export const messageAvis = (nom: string, quantite: number, langue: Langue): string => (langue === 'wo'
  ? `Salaamaalekum ${nom}, man la, Babacar bu Volaille Link. Jërëjëf ci sa komaandu ${quantite} ginaar. Ndax neex na la ? Su nga ko nangoo, bëgg naa wane say wax ci sit bi.`
  : `Bonjour ${nom}, c’est Babacar de Volaille Link. Merci pour votre commande de ${poulets(quantite)}. Êtes-vous satisfait ? Si vous êtes d’accord, j’aimerais afficher votre avis sur le site.`);

export const lienWhatsApp = (numero: string, texte: string): string =>
  `https://wa.me/${numero.replace(/\D/g, '')}?text=${encodeURIComponent(texte)}`;

/** Règles de Volaille Link, partagées par le site et le serveur. Montants en francs CFA, toujours entiers. */

export const STATUTS = ['NOUVELLE', 'AVANCE_ATTENDUE', 'CONFIRMEE', 'LIVREE', 'TERMINEE', 'ANNULEE'] as const;
export type Statut = (typeof STATUTS)[number];

const SUIVANTS: Record<Statut, readonly Statut[]> = {
  NOUVELLE: ['AVANCE_ATTENDUE', 'CONFIRMEE', 'ANNULEE'],
  AVANCE_ATTENDUE: ['CONFIRMEE', 'ANNULEE'],
  CONFIRMEE: ['LIVREE', 'ANNULEE'],
  LIVREE: ['TERMINEE'],
  TERMINEE: [],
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

export type Region = 'DAKAR' | 'AUTRE_REGION';
const simplifier = (s: string): string =>
  s.toLowerCase().replaceAll('œ', 'oe').normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
const LIEUX_DAKAR = ['dakar', 'pikine', 'guediawaye', 'rufisque', 'keur massar', 'almadies', 'ngor', 'yoff', 'ouakam', 'mermoz',
  'sacre coeur', 'fann', 'point e', 'plateau', 'medina', 'liberte', 'parcelles', 'hann', 'thiaroye', 'yeumbeul', 'malika', 'mbao',
  'bargny', 'diamniadio', 'sangalkam', 'sebikotane', 'bambilor', 'patte d oie', 'dieuppeul', 'castors', 'sicap', 'colobane',
  'gueule tapee', 'biscuiterie', 'camberene'];
/** Gratuit dans toute la région de Dakar, payant ailleurs. Babacar peut corriger à la main. */
export const devinerRegion = (lieu: string): Region => {
  const net = ` ${simplifier(lieu)} `;
  return LIEUX_DAKAR.some((l) => net.includes(` ${l} `)) ? 'DAKAR' : 'AUTRE_REGION';
};

/** Un mobile sénégalais sous la forme +221771234567, ou null. */
export function normaliserNumero(saisi: string): string | null {
  const n = saisi.replace(/[\s.()-]/g, '').replace(/^(\+|00)?221(?=\d{9}$)/, '');
  return /^7\d{8}$/.test(n) ? `+221${n}` : null;
}

/** 1210000 devient « 1 210 000 F ». */
export const francs = (n: number): string => `${String(n).replace(/(?<=\d)(?=(\d{3})+$)/g, ' ')} F`;

/** Le jour à Dakar, « AAAA-MM-JJ ». Dakar est à l'heure universelle toute l'année. */
export const jourDakar = (quand: Date = new Date()): string => quand.toISOString().slice(0, 10);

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

export type Langue = 'fr' | 'wo';
export interface Demande {
  reference: string; quantite: number; type: string | null; pretACuire: boolean; zone: string | null; nom: string; telephone: string;
  lieu: string; region: Region; date: string | null; avance: boolean;
}

/** Message du client. Il ne contient jamais de prix ni de nom d'éleveur. */
export function messageClient(d: Demande, langue: Langue): string {
  const m = (fr: string, wo: string): string => (langue === 'wo' ? wo : fr);
  const quoi = d.type ? `${d.quantite} × ${d.type}` : `${d.quantite} ${m(d.quantite > 1 ? 'poulets' : 'poulet', 'ginaar')}`;
  return [
    m('Bonjour Babacar, je souhaite commander sur Volaille Link.', 'Salaamaalekum Babacar, bëgg naa komaande ci Volaille Link.'), '',
    `${m('Commande', 'Komaand')} : ${d.reference}`,
    `${m('Produit', 'Ginaar')} : ${quoi}, ${d.pretACuire ? m('prêt à cuire', 'pare ngir togg') : m('vivant', 'buy dund')}`,
    d.zone && `${m('Zone de l’éleveur', 'Barab')} : ${d.zone}`,
    `${m('Nom', 'Tur')} : ${d.nom}`, `Tel : ${d.telephone}`,
    `${m('Livraison', 'Yóbbu')} : ${d.lieu} (${d.region === 'DAKAR' ? m('gratuite', 'amul fay') : m('payante', 'dañuy fay')})`,
    d.date && `${m('Date', 'Kañ')} : ${d.date.split('-').reverse().join('/')}`,
    d.avance && m('J’ai noté que la moitié du prix est à verser d’avance.', 'Xam naa ne dinaa jiital genn-wàllu njëg li.'), '',
    m('Quel est votre prix ?', 'Ñaata la ?'),
  ].filter((x): x is string => typeof x === 'string').join('\n');
}

export function messagePrix(reference: string, type: string, pretACuire: boolean, lieu: string, c: Commande): string {
  const k = calculer(c);
  return [
    `Bonjour, voici le prix de votre commande ${reference}.`, '',
    `${c.quantite} × ${type}, ${pretACuire ? 'prêt à cuire' : 'vivant'} : ${francs(c.prixVente * c.quantite)}`,
    `Livraison à ${lieu} : ${c.livraisonClient === 0 ? 'gratuite' : francs(c.livraisonClient)}`, `Total : ${francs(k.total)}`, '',
    ...(k.avance ? [`Avance à verser : ${francs(k.avance)}`, `Reste à payer après la livraison : ${francs(k.total - k.avance)}`]
      : ['Vous payez après la livraison.']), '', 'Vous confirmez ?',
  ].join('\n');
}

export const lienWhatsApp = (numero: string, texte: string): string =>
  `https://wa.me/${numero.replace(/\D/g, '')}?text=${encodeURIComponent(texte)}`;

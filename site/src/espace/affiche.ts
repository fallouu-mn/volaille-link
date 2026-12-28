import { tant, typeAccorde } from '../../../partage/accords.ts';
import { jourDakar, resteAReserver } from '../../../partage/metier.ts';
import type { OffreEspace } from '../../../partage/modeles.ts';
import { TEXTES } from '../../../partage/textes.ts';
import { nombre } from '../public/mots.ts';
import { accord, enDate, numero as enNumero } from './mots.ts';
import { codeQr } from './qr.ts';

export const lienDirect = (numero: string): string => `https://wa.me/${numero.replace(/\D/g, '')}`;
/** Ce qu'ouvre le code de la carte : le site quand il a son adresse, WhatsApp en attendant. */
export const adresseCarte = (numero: string, site: string | null): string => site ?? lienDirect(numero);
/** « volaille-link.sn », sans « https:// » : plus facile à recopier. */
export const siteEcrit = (site: string): string => new URL(site).host;

/** Les seuls mots écrits sur l'image d'une offre. Ni prix, ni éleveur : ils ne sont même pas lus ici. */
export interface MotsAffiche { nombre: string; mot: string; type: string; tout: string; quand: string; lieu: string; date: string; illustration: boolean }
export function motsAffiche({ stock, gardes, disponibleLe, nomType, zone, poids, photoUrl, photoIllustration }: Pick<OffreEspace, 'stock' | 'gardes' | 'disponibleLe' | 'nomType' | 'zone' | 'poids' | 'photoUrl' | 'photoIllustration'>, quand: Date = new Date()): MotsAffiche {
  const n = disponibleLe ? resteAReserver(stock, gardes) : stock;
  // « 200, poulets fermiers » : le mot « poulets » s'ajoute seulement quand le nom du type ne le dit pas.
  const type = typeAccorde(n, nomType), tout = tant(n, nomType);
  return { nombre: nombre(n), mot: tout.endsWith(`, ${type}`) ? accord(n, 'poulet') : '', type, tout, quand: disponibleLe ? `Prêts le ${enDate(disponibleLe)}, à réserver` : TEXTES.offres_h[0], lieu: poids ? `${zone}, ${poids}` : zone, date: `Stock du ${enDate(jourDakar(quand))}`, illustration: Boolean(photoUrl && photoIllustration) };
}
/** Pour un lecteur d'écran, et pour relire ce que l'image dit. */
export const direAffiche = (m: MotsAffiche): string => `${m.tout}. ${m.quand}. ${m.lieu}. ${m.date}.${m.illustration ? ' Photo d’illustration.' : ''}`;

/** Le texte court qui part avec l'image. Le lien de l'offre s'ajoute quand le site a son adresse. */
export const texteAffiche = (m: MotsAffiche, numero: string, offreId: number, site: string | null): string =>
  [`${m.tout[0]!.toUpperCase()}${m.tout.slice(1)}, ${m.quand[0]!.toLowerCase()}${m.quand.slice(1)}.`, `${m.lieu}.`, '', 'Écrivez à Babacar sur WhatsApp :', lienDirect(numero), ...(site ? ['', 'Voir l’offre sur le site :', `${site}/offre/${offreId}`] : [])].join('\n');

type Pinceau = CanvasRenderingContext2D;
const NUIT = '#07281c', VERT = '#0b4a32', MAIS = '#ffc13b';
const TITRES = "'Gabarito Variable', 'Gabarito Plus', sans-serif", CORPS = "'Figtree Variable', 'Figtree Plus', sans-serif";
/** Les polices du site doivent être là avant de dessiner, sinon l'image garde Arial. */
const polices = (): Promise<unknown> => Promise.all([`800 100px ${TITRES}`, `700 40px ${TITRES}`, `600 30px ${CORPS}`, `800 40px ${CORPS}`].map((f) => document.fonts.load(f)));

/** Écrit sans jamais dépasser `max` : un nom long devient plus petit. Renvoie la largeur prise. */
function ecrire(g: Pinceau, texte: string, x: number, y: number, max: number, taille: number, graisse: number, famille: string): number {
  let t = taille;
  do g.font = `${graisse} ${t}px ${famille}`; while (g.measureText(texte).width > max && --t > 16);
  g.fillText(texte, x, y, max);
  return Math.min(max, g.measureText(texte).width);
}
function rond(g: Pinceau, x: number, y: number, l: number, h: number, r: number): void {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + l, y, x + l, y + h, r); g.arcTo(x + l, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + l, y, r); g.closePath(); g.fill();
}
/** Le code, dans son carré blanc : quatre cases vides autour, des cases entières pour rester net. */
function qr(g: Pinceau, texte: string, x: number, y: number, cote: number, r: number): void {
  const m = codeQr(texte), u = Math.floor(cote / (m.length + 8)), d = (cote - u * m.length) / 2 | 0;
  g.fillStyle = '#fff'; rond(g, x, y, cote, cote, r); g.fillStyle = NUIT;
  m.forEach((l, i) => l.forEach((noir, j) => { if (noir) g.fillRect(x + d + j * u, y + d + i * u, u, u); }));
}
export interface Coq { corps: string; crete: string }
function logo(g: Pinceau, coq: Coq, x: number, y: number, largeur: number, couleur: string): void {
  g.save(); g.translate(x, y); g.scale(largeur / 170, largeur / 170); g.lineWidth = 7; g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = couleur; g.stroke(new Path2D(coq.corps)); g.strokeStyle = '#f26b1d'; g.stroke(new Path2D(coq.crete)); g.restore();
}
function toile(l: number, h: number): [HTMLCanvasElement, Pinceau] { const c = document.createElement('canvas'); c.width = l; c.height = h; return [c, c.getContext('2d')!]; }
const enFichier = (c: HTMLCanvasElement, type: string): Promise<Blob> => new Promise((ok, non) => { c.toBlob((b) => { if (b) ok(b); else non(new Error('image')); }, type, 0.92); });
async function lireImage(src: string, ailleurs = false): Promise<HTMLImageElement> { const i = new Image(); if (ailleurs) i.crossOrigin = 'anonymous'; i.src = src; await i.decode(); return i; }

/** 1080 × 1350 : la taille d'un statut ou d'une publication. `dessin` : le poulet du site, quand il n'y a pas de photo. */
export async function dessinerAffiche(o: { mots: MotsAffiche; photoUrl: string | null; fond: string; dessin: SVGSVGElement; numero: string; coq: Coq }): Promise<{ image: Blob; sansPhoto: boolean }> {
  const { mots: m } = o, HAUT = 920, [c, g] = toile(1080, 1350);
  const photo = o.photoUrl ? await lireImage(o.photoUrl, true).catch(() => null) : null;
  await polices();
  g.fillStyle = photo ? VERT : o.fond; g.fillRect(0, 0, 1080, HAUT);
  if (photo) {
    const r = Math.max(1080 / photo.naturalWidth, HAUT / photo.naturalHeight), l = 1080 / r, h = HAUT / r;
    g.drawImage(photo, (photo.naturalWidth - l) / 2, (photo.naturalHeight - h) / 2, l, h, 0, 0, 1080, HAUT);
  } else {
    const s = o.dessin.cloneNode(true) as SVGSVGElement; s.setAttribute('width', '800'); s.setAttribute('height', '752');
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(s)], { type: 'image/svg+xml' }));
    try { g.drawImage(await lireImage(url), 150, 150, 800, 752); } finally { URL.revokeObjectURL(url); }
  }
  g.fillStyle = '#fff'; rond(g, 48, 48, 372, 92, 46); logo(g, o.coq, 74, 64, 82, NUIT); g.fillStyle = NUIT; ecrire(g, 'Volaille Link', 172, 108, 220, 38, 800, TITRES);
  if (photo && m.illustration) { g.fillStyle = 'rgba(7, 40, 28, .82)'; rond(g, 706, HAUT - 78, 326, 54, 27); g.fillStyle = '#fff'; ecrire(g, 'Photo d’illustration', 732, HAUT - 41, 274, 28, 600, CORPS); }
  g.fillStyle = NUIT; g.fillRect(0, HAUT, 1080, 1350 - HAUT);
  g.fillStyle = MAIS; const l = ecrire(g, m.nombre, 56, 1068, 440, 156, 800, TITRES);
  g.fillStyle = '#fff'; if (m.mot) ecrire(g, m.mot, 56 + l + 20, 1068, 180, 50, 700, TITRES);
  ecrire(g, m.type, 56, 1152, 640, 62, 700, TITRES);
  g.fillStyle = MAIS; ecrire(g, m.quand, 56, 1212, 640, 36, 700, CORPS);
  g.fillStyle = '#d5e8dc'; ecrire(g, m.lieu, 56, 1264, 640, 34, 500, CORPS); ecrire(g, m.date, 56, 1314, 640, 27, 500, CORPS);
  qr(g, lienDirect(o.numero), 727, 952, 297, 24);
  g.fillStyle = '#fff'; g.textAlign = 'center'; ecrire(g, 'Écrivez à Babacar', 875, 1282, 300, 30, 600, CORPS); ecrire(g, enNumero(o.numero), 875, 1324, 300, 36, 800, CORPS);
  return { image: await enFichier(c, 'image/jpeg'), sansPhoto: Boolean(o.photoUrl && !photo) };
}

/** La carte de Babacar : 85 × 55 mm, à 300 points par pouce. Fond blanc, pour ménager l'encre. */
export async function dessinerCarte(numero: string, site: string | null, coq: Coq): Promise<Blob> {
  const [c, g] = toile(1004, 650);
  await polices();
  g.fillStyle = '#fff'; g.fillRect(0, 0, 1004, 650); g.fillStyle = VERT; g.fillRect(612, 0, 392, 650);
  logo(g, coq, 64, 66, 128, NUIT);
  g.fillStyle = NUIT; ecrire(g, 'Volaille Link', 62, 268, 500, 80, 800, TITRES);
  g.fillStyle = '#4b6257'; ecrire(g, 'Poulets vivants ou prêts à cuire', 64, 318, 490, 30, 600, CORPS);
  g.fillStyle = NUIT; const h = site ? 40 : 0; // l'adresse prend une ligne de plus
  ecrire(g, 'Babacar,', 64, 462 - h, 490, 44, 700, TITRES); ecrire(g, 'l’expert du marché', 64, 510 - h, 490, 44, 700, TITRES);
  g.fillStyle = '#b8430a'; ecrire(g, enNumero(numero), 64, 582 - h, 490, 52, 800, CORPS);
  if (site) { g.fillStyle = NUIT; ecrire(g, siteEcrit(site), 64, 594, 490, 36, 700, CORPS); }
  qr(g, adresseCarte(numero, site), 660, 112, 297, 24);
  g.fillStyle = '#fff'; g.textAlign = 'center'; ecrire(g, 'Scannez pour', 808, 478, 330, 36, 700, CORPS); ecrire(g, site ? 'voir les poulets' : 'm’écrire sur WhatsApp', 808, 522, 330, 36, 700, CORPS);
  return enFichier(c, 'image/png');
}

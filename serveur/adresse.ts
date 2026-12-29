import { BlockList, isIPv4, isIPv6 } from 'node:net';

// L'intermédiaire qui nous parle directement est chez l'hébergeur, donc sur une adresse privée.
const PRIVEES = new BlockList();
for (const [debut, taille] of [['10.0.0.0', 8], ['172.16.0.0', 12], ['192.168.0.0', 16], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16]] as const) PRIVEES.addSubnet(debut, taille);
for (const [debut, taille] of [['::1', 128], ['fc00::', 7], ['fe80::', 10]] as const) PRIVEES.addSubnet(debut, taille, 'ipv6');

const simple = (adresse: string): string => adresse.replace(/^::ffff:(?=\d+\.)/i, '');
const privee = (adresse: string): boolean => {
  const a = simple(adresse);
  return isIPv4(a) ? PRIVEES.check(a) : isIPv6(a) && PRIVEES.check(a, 'ipv6');
};

/** Nombre d'intermédiaires entre le visiteur et nous : 0 sur le PC, obligatoire en ligne. */
export function lireProxys(valeur: string | undefined, enLigne: boolean): number {
  if (!enLigne) return 0;
  if (!/^[1-9]$/.test(valeur ?? '')) throw new Error('Il manque PROXYS, de 1 à 9 : le nombre d’intermédiaires de l’hébergeur (voir prompts/7-mise-en-ligne.md).');
  return Number(valeur);
}

/**
 * X-Forwarded-For se lit depuis la fin : seuls nos `nombre` intermédiaires y ont écrit des adresses sûres.
 * Le début de la liste peut être inventé par le visiteur, on ne le lit jamais.
 */
export const confiance = (nombre: number) => (adresse: string, rang: number): boolean => rang < nombre && (rang > 0 || privee(adresse));

/**
 * Dit si `PROXYS` est le bon chiffre, en une phrase sans aucune adresse. Cloudflare, devant l'hébergeur, écrit l'adresse du visiteur dans `CF-Connecting-IP` et refuse un visiteur qui l'invente.
 * Le bon chiffre est sa place dans la liste, comptée depuis la fin : après elle, il n'y a que des intermédiaires. Sert seulement à prévenir : aucun blocage ne lit cet en-tête.
 */
export function direProxys(regle: number, directe: string, liste: string | undefined, visiteur: string | undefined): string {
  const places = (liste ?? '').split(',').map((a) => a.trim()).filter(Boolean).reverse();
  const genres = places.slice(0, 4).map((a) => (privee(a) ? 'privée' : 'publique')).join(', ') || 'aucune';
  if (!privee(directe)) return `PROXYS : ${regle}, mais il n’est pas lu : l’intermédiaire direct n’est pas sur une adresse privée. À corriger dans le code.`;
  const place = visiteur ? places.findIndex((a) => cleAdresse(a) === cleAdresse(visiteur)) + 1 : 0;
  if (!place) return `PROXYS : ${regle}, pas mesuré : ${visiteur ? 'le visiteur n’est pas dans la liste' : 'pas de CF-Connecting-IP'}. Adresses depuis la fin : ${genres}.`;
  return place === regle ? `PROXYS : ${regle}, c’est le bon chiffre.` : `PROXYS : ${regle}, ce n’est PAS le bon chiffre. Écrivez ${place}.`;
}

/** Ce qu'on bloque : une adresse IPv4, ou tout le réseau /64 d'une adresse IPv6, car un seul abonné le possède en entier. */
export function cleAdresse(ip: string): string {
  const a = simple(ip);
  if (!isIPv6(a)) return a.slice(0, 64);
  const [debut = '', fin] = a.toLowerCase().split('%')[0]!.split('::');
  const gauche = debut ? debut.split(':') : [];
  const droite = fin ? fin.split(':') : [];
  const groupes = fin === undefined ? gauche : [...gauche, ...Array<string>(Math.max(0, 8 - gauche.length - droite.length)).fill('0'), ...droite];
  return `${groupes.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

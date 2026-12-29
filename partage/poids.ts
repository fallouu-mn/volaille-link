/*
 * Le poids d'un lot s'écrit toujours pareil, « 1,5 à 1,8 kg » : le client le lit, et le site le relit ici pour filtrer et comparer.
 * Les anciens poids, écrits à la main par Babacar, restent tels quels. On les relit quand c'est possible.
 */
export const GRAMMES = { min: 100, max: 20_000 } as const;
const bon = (g: number): boolean => g >= GRAMMES.min && g <= GRAMMES.max;

/** « 1,5 » en kilos devient 1500 grammes. `null` : ce n'est pas un poids de poulet. */
export function enGrammes(kg: string): number | null {
  const t = kg.replace(/\s|kg/gi, '').replace(',', '.');
  const g = /^\d{1,2}(\.\d{1,3})?$/.test(t) ? Math.round(Number(t) * 1000) : 0;
  return bon(g) ? g : null;
}
export const ditKg = (g: number): string => String(g / 1000).replace('.', ',');
export const ditPoids = (min: number, max: number): string => (min === max ? `${ditKg(min)} kg` : `${ditKg(min)} à ${ditKg(max)} kg`);

/** Relit un poids écrit : « 1,5 à 1,8 kg », « 1.5-1.8kg », « 1500 g ». `null` : on ne devine pas. */
export function lirePoids(texte: string | null): [min: number, max: number] | null {
  const t = (texte ?? '').toLowerCase(), l = (t.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => Number(n.replace(',', '.')));
  if (!l.length || l.length > 2) return null;
  const facteur = /\d\s*g/.test(t) && !/k/.test(t) ? 1 : 1000, g = l.map((n) => Math.round(n * facteur)).sort((a, b) => a - b);
  return g.every(bon) ? [g[0]!, g.at(-1)!] : null;
}
const net = (t: string): string => t.toLowerCase().replace(/\s+/g, '');
/** Le même poids, même écrit autrement. */
export function memePoids(a: string | null, b: string | null): boolean {
  if (!a || !b) return !a && !b;
  const x = lirePoids(a), y = lirePoids(b);
  return net(a) === net(b) || Boolean(x && y && x[0] === y[0] && x[1] === y[1]);
}

/** Les poids que le client peut choisir dans la liste, en grammes. Un lot « 1,4 à 1,7 kg » est dans les deux premiers. */
export const TRANCHES = [[0, 1500], [1500, 2000], [2000, Infinity]] as const;
export function dansTranche(poids: string | null, i: number): boolean {
  const p = lirePoids(poids), t = TRANCHES[i];
  return Boolean(p && t && (p[0] === p[1] ? p[0] >= t[0] && p[0] < t[1] : p[0] < t[1] && p[1] > t[0]));
}

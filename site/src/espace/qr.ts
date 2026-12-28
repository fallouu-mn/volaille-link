// Un code QR, sans bibliothèque : texte simple, correction moyenne (« M »), jusqu'à 106 caractères. Vérifié contre deux autres programmes (docs/decisions.md).
/** Par version : octets utiles d'un bloc, octets de correction d'un bloc, nombre de blocs. */
const TAILLES = [[16, 10, 1], [28, 16, 1], [44, 26, 1], [32, 18, 2], [43, 24, 2], [27, 16, 4]] as const;

const EXP: number[] = [], LOG: number[] = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
const fois = (a: number, b: number): number => (a && b ? EXP[(LOG[a]! + LOG[b]!) % 255]! : 0);

/** Les octets qui permettent de relire un code abîmé (Reed-Solomon). */
function correction(donnees: readonly number[], combien: number): number[] {
  let poly = [1];
  for (let i = 0; i < combien; i++) poly = [...poly, 0].map((c, k) => c ^ fois(poly[k - 1] ?? 0, EXP[i]!));
  const reste = [...donnees, ...Array<number>(combien).fill(0)];
  for (let i = 0; i < donnees.length; i++) { const t = reste[i]!; if (t) poly.forEach((c, k) => { reste[i + k]! ^= fois(c, t); }); }
  return reste.slice(donnees.length);
}

function octets(texte: string): { version: number; suite: number[] } {
  const brut = [...new TextEncoder().encode(texte)];
  const version = TAILLES.findIndex(([utiles, , blocs]) => brut.length + 2 <= utiles * blocs) + 1;
  if (!version) throw new Error('Texte trop long pour un code QR.');
  const [utiles, corr, blocs] = TAILLES[version - 1]!, total = utiles * blocs;
  // 0100 (des octets), la longueur sur 8 bits, le texte, puis 0000 : tout est décalé d'un demi-octet.
  const demis = [4, brut.length >> 4, brut.length & 15, ...brut.flatMap((o) => [o >> 4, o & 15]), 0];
  const d = Array.from({ length: demis.length / 2 }, (_, i) => (demis[2 * i]! << 4) | demis[2 * i + 1]!);
  for (let i = 0; d.length < total; i++) d.push(i % 2 ? 0x11 : 0xec);
  const parts = Array.from({ length: blocs }, (_, b) => d.slice(b * utiles, (b + 1) * utiles)), corrs = parts.map((p) => correction(p, corr));
  const meler = (l: number[][], n: number) => Array.from({ length: n }, (_, i) => l.map((p) => p[i]!)).flat();
  return { version, suite: [...meler(parts, utiles), ...meler(corrs, corr)] };
}

const MASQUES: ((l: number, c: number) => boolean)[] = [(l, c) => (l + c) % 2 === 0, (l) => l % 2 === 0, (_, c) => c % 3 === 0, (l, c) => (l + c) % 3 === 0, (l, c) => ((l >> 1) + Math.floor(c / 3)) % 2 === 0,
  (l, c) => ((l * c) % 2) + ((l * c) % 3) === 0, (l, c) => (((l * c) % 2) + ((l * c) % 3)) % 2 === 0, (l, c) => (((l + c) % 2) + ((l * c) % 3)) % 2 === 0];

/** Plus la note est haute, plus le dessin gêne la lecture. */
function gene(m: boolean[][]): number {
  const n = m.length;
  let note = 0, noirs = 0;
  for (const g of [m, m[0]!.map((_, c) => m.map((l) => l[c]!))]) for (const l of g) {
    for (let i = 0; i < n;) { let j = i; while (j < n && l[j] === l[i]) j++; if (j - i >= 5) note += j - i - 2; i = j; }
    const s = l.map(Number).join('');
    for (let i = 0; i + 11 <= n; i++) if (/^(10111010000|00001011101)/.test(s.slice(i))) note += 40;
  }
  for (let l = 0; l < n; l++) for (let c = 0; c < n; c++) { noirs += Number(m[l]![c]); if (l && c && m[l]![c] === m[l - 1]![c] && m[l]![c] === m[l]![c - 1] && m[l]![c] === m[l - 1]![c - 1]) note += 3; }
  return note + Math.floor(Math.abs((noirs * 100) / (n * n) - 50) / 5) * 10;
}

/** Les cases du code, ligne par ligne. Vrai = foncé. Laisser quatre cases claires tout autour. */
export function codeQr(texte: string): boolean[][] {
  const { version, suite } = octets(texte), n = 17 + 4 * version;
  const fixe = Array.from({ length: n }, () => Array<boolean | null>(n).fill(null));
  const poser = (l: number, c: number, v: boolean) => { if (l >= 0 && c >= 0 && l < n && c < n) fixe[l]![c] = v; };
  for (const [l0, c0] of [[3, 3], [3, n - 4], [n - 4, 3]] as const) for (let l = -4; l <= 4; l++) for (let c = -4; c <= 4; c++) { const d = Math.max(Math.abs(l), Math.abs(c)); poser(l0 + l, c0 + c, d !== 2 && d !== 4); }
  if (version > 1) for (let l = -2; l <= 2; l++) for (let c = -2; c <= 2; c++) poser(n - 7 + l, n - 7 + c, Math.max(Math.abs(l), Math.abs(c)) !== 1);
  for (let i = 8; i < n - 8; i++) { poser(6, i, i % 2 === 0); poser(i, 6, i % 2 === 0); }
  /** Le numéro du masque, écrit deux fois avec sa propre correction. */
  const reglage = (masque: number) => {
    let r = masque << 10; // « M » s'écrit 00
    for (let b = 14; b >= 10; b--) if (r & (1 << b)) r ^= 0x537 << (b - 10);
    const f = ((masque << 10) | r) ^ 0x5412, bit = (i: number) => ((f >> i) & 1) === 1;
    for (let i = 0; i < 8; i++) { poser(i < 6 ? i : i + 1, 8, bit(i)); poser(8, n - 1 - i, bit(i)); }
    for (let i = 8; i < 15; i++) { poser(8, i < 9 ? 7 : 14 - i, bit(i)); poser(n - 15 + i, 8, bit(i)); }
    poser(n - 8, 8, true);
  };
  reglage(0);
  const libre = fixe.map((l) => l.map((v) => v === null)), bits = suite.flatMap((o) => Array.from({ length: 8 }, (_, i) => ((o >> (7 - i)) & 1) === 1));
  const ordre: [number, number][] = [];
  for (let c = n - 1, haut = true; c > 0; c -= 2, haut = !haut) { if (c === 6) c--; for (let i = 0; i < n; i++) for (const k of [c, c - 1]) { const l = haut ? n - 1 - i : i; if (libre[l]![k]) ordre.push([l, k]); } }
  return MASQUES.map((masque, m) => {
    reglage(m);
    const g = fixe.map((l) => l.map(Boolean));
    ordre.forEach(([l, c], i) => { g[l]![c] = (bits[i] ?? false) !== masque(l, c); });
    return { g, note: gene(g) };
  }).reduce((a, b) => (b.note < a.note ? b : a)).g;
}

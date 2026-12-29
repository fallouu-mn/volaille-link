import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { DUREES, genre } from '../site/src/public/transitions.ts';

const css = readFileSync(new URL('../site/src/public/site.css', import.meta.url), 'utf8'), accueil = readFileSync(new URL('../site/src/public/accueil.css', import.meta.url), 'utf8');
const secondes = (s: string): number => (s.endsWith('ms') ? parseFloat(s) / 1000 : parseFloat(s));
/** Durée et attente d'une animation écrite en CSS, en secondes. */
const fin = (nom: string): number => {
  const m = new RegExp(`animation: ${nom} ([^;]+);`).exec(css);
  assert.ok(m, `${nom} introuvable`);
  return [...m[1]!.replace(/cubic-bezier\([^)]*\)/g, '').matchAll(/(?<![\w-])\.?\d[\d.]*m?s\b/g)].reduce((a, [d]) => a + secondes(d), 0);
};

test('aucune transition ne dépasse une seconde', () => {
  assert.ok(DUREES.trait * 2 <= 1000, 'le tracé vert : couvrir, puis découvrir');
  assert.ok(DUREES.deplie + 5 * DUREES.ligne <= 800, 'le dépliage, dernière carte comprise');
  assert.ok(DUREES.zoom <= 1000 && DUREES.retour < DUREES.zoom, 'le retour est plus court');
  for (const nom of ['monte', 'feuille1', 'feuille2', 'voile']) { const d = fin(nom); assert.ok(d > 0.2 && d <= 1, `${nom} : ${d} s`); }
});

test('une fenêtre qui défile n’a aucune animation : elle est lisible tout de suite', () => {
  const espace = readFileSync(new URL('../site/src/espace/espace.css', import.meta.url), 'utf8');
  for (const [nom, source] of [['.corps', css], ['.tir', espace], ['.apercu-fete', espace]] as const) {
    const regles = [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1]!.replace(/\/\*[^]*?\*\//g, '').split(',').some((s) => s.trim().endsWith(nom))).map((m) => m[2]!);
    assert.ok(regles.some((r) => /overflow-y: auto/.test(r)), `${nom} défile`);
    for (const r of regles) assert.doesNotMatch(r, /(^|[\s;])(animation|transition|transform|translate|opacity)[\w-]*:/, nom);
  }
});

test('chaque passage a sa transition', () => {
  assert.equal(genre('/poulets', false, false), 'deplie');
  assert.equal(genre('/offre/3', false, true), 'zoom');
  assert.equal(genre('/offre/3', false, false), 'rien');
  for (const ou of ['/', '/babacar', '/confidentialite']) assert.equal(genre(ou, false, false), 'trait', ou);
  for (const ou of ['/', '/poulets', '/offre/3']) assert.equal(genre(ou, true, true), 'retour', ou);
});

test('les polices n’obligent pas le téléphone à ouvrir les siennes', () => {
  // Un seul morceau sous le nom principal, sinon Chrome ouvre Arial avant le premier affichage. Mesuré le 28 décembre 2026 : voir docs/avancement.md.
  const polices = readFileSync(new URL('../site/src/polices.css', import.meta.url), 'utf8'), page = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  for (const nom of ['figtree', 'gabarito']) {
    const morceaux = [...polices.matchAll(/@font-face \{ font-family: '(\w+) Variable'[^}]*files\/([\w-]+\.woff2)/g)].filter((m) => m[1]!.toLowerCase() === nom).map((m) => m[2]);
    assert.deepEqual(morceaux, [`${nom}-latin-wght-normal.woff2`]);
    assert.match(page, new RegExp(`rel="preload" as="font"[^>]*${morceaux[0]}`), 'demandée dès l’ouverture');
  }
});

test('les animations ne bougent que `transform`, `opacity`, et le trait des dessins', () => {
  for (const [nom, texte] of [['site.css', css], ['accueil.css', accueil]] as const) for (const m of texte.matchAll(/@keyframes (\w+) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g))
    for (const p of m[2]!.matchAll(/([a-z-]+):/g)) assert.ok(['transform', 'opacity', 'stroke-dashoffset'].includes(p[1]!), `${nom}, ${m[1]} : ${p[1]}`);
});

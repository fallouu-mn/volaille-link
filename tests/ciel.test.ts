import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cielDe, CIELS, soleilDakar } from '../site/src/public/ciel.ts';

const a = (jour: string, heure: string) => cielDe(new Date(`2026-${jour}T${heure}:00Z`));

test('le ciel suit l’heure de Dakar, en hiver comme en été', () => {
  assert.deepEqual(['03:00', '06:30', '07:30', '09:30', '12:00', '16:00', '17:45', '18:45', '20:00', '23:59'].map((h) => a('12-28', h)), ['nuit', 'nuit', 'matin', 'matin', 'jour', 'jour', 'soir', 'soir', 'nuit', 'nuit']);
  // En juin, le soleil se couche presque une heure plus tard.
  assert.deepEqual([a('06-21', '19:30'), a('06-21', '20:30'), a('12-28', '19:30')], ['soir', 'nuit', 'nuit']);
});

test('le lever et le coucher du soleil à Dakar sont justes à un quart d’heure près', () => {
  // Les heures connues à Dakar, autour des deux solstices.
  for (const [jour, lever, coucher] of [['06-21', 6.7, 19.67], ['12-21', 7.45, 18.75]] as const) {
    const s = soleilDakar(new Date(`2026-${jour}T12:00:00Z`));
    assert.ok(Math.abs(s.lever - lever) < 0.27 && Math.abs(s.coucher - coucher) < 0.27, `${jour} : ${s.lever}, ${s.coucher}`);
  }
});

test('à chaque moment, le titre et le bouton se lisent sur toutes les couleurs du ciel', () => {
  const css = readFileSync(new URL('../site/src/public/accueil.css', import.meta.url), 'utf8');
  const clarte = (h: string): number => { const [r, v, b] = [1, 3, 5].map((i) => { const x = parseInt(h.slice(i, i + 2), 16) / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }) as [number, number, number]; return 0.2126 * r + 0.7152 * v + 0.0722 * b; };
  const contraste = (x: string, y: string): number => { const [p, q] = [clarte(x), clarte(y)].sort((m, n) => n - m) as [number, number]; return (p + 0.05) / (q + 0.05); };
  for (const c of CIELS) {
    const regle = new RegExp(`\\.${c === 'matin' ? 'hero' : `ciel-${c}`} \\{ (--ciel: [^}]*)\\}`).exec(css)![1]!, ciel = /--ciel: ([^;]*);/.exec(regle)![1]!.match(/#[0-9a-f]{6}/g)!;
    assert.equal(ciel.length, 3);
    const texte = /[^-]color: (#[0-9a-f]{6})/.exec(regle)?.[1] ?? '#07281c', bouton = c === 'nuit' ? '#ffc13b' : '#0b4a32';
    for (const fond of ciel) { assert.ok(contraste(texte, fond) >= 7, `${c} : titre sur ${fond}, ${contraste(texte, fond).toFixed(1)}`); assert.ok(contraste(bouton, fond) >= 3, `${c} : bouton sur ${fond}, ${contraste(bouton, fond).toFixed(1)}`); }
  }
});

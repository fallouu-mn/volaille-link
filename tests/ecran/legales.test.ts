import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { INFOS, manques, QUESTIONS, type Info } from '../../partage/legal.ts';

test('les pages légales ne sont dans le site construit que si rien ne manque', () => {
  const code = readdirSync('site/dist', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(js|html)$/.test(f)).map((f) => readFileSync(`site/dist/${f}`, 'utf8')).join('\n');
  assert.ok(code.includes('/confidentialite'), 'le site est bien construit');
  const pretes = manques().length === 0;
  // Son nom complet est aussi dans le texte de son vocal, à sa demande : là, une seule fois, et nulle part ailleurs.
  const vocal = 'appelle Babacar Jean Ndiaye';
  assert.equal(code.split(vocal).length, 2, 'le texte du vocal, une seule fois');
  const ailleurs = code.replace(vocal, '');
  for (const marque of ['Jean Ndiaye', 'path:`/conditions`', 'mentions-legales', 'Votre demande n’est pas encore une vente']) assert.equal(ailleurs.includes(marque), pretes, marque);
  if (!pretes) assert.ok(!code.includes('À compléter'), 'jamais de brouillon en ligne');
});

test('une seule information vide suffit à tout retenir', () => {
  const pleines = Object.fromEntries(Object.keys(QUESTIONS).map((c) => [c, 'x'])) as Record<Info, string>;
  assert.deepEqual(manques(pleines), []);
  for (const c of Object.keys(INFOS) as Info[]) assert.deepEqual(manques({ ...pleines, [c]: ' ' }), [c]);
});

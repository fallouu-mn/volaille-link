import { useState } from 'react';
import { useLangue } from '../langue.tsx';
import { enEtat } from './mots.ts';

/** De dix en dix à partir de 50 poulets. C'est aussi là que Babacar peut réunir plusieurs éleveurs. */
export const GRAND = 50;

/** Moins, le nombre, plus. `grand` : les boutons vont de dix en dix à partir de 50. Pendant la frappe le champ peut être vide ; en sortant il reprend une vraie quantité. */
export function Quantite({ id, valeur, changer, grand = false, max = 100_000 }: { id: string; valeur: number; changer: (n: number) => void; grand?: boolean; max?: number }) {
  const { t } = useLangue();
  const [saisie, setSaisie] = useState<string | null>(null);
  const borner = (n: number): number => Math.max(1, Math.min(max, Math.round(n) || 1));
  const bouger = (n: number) => { setSaisie(null); changer(borner(n)); };
  const moins10 = grand && valeur > GRAND, plus10 = grand && valeur >= GRAND;
  return (
    <div className="pas-q">
      <button type="button" aria-label={t(moins10 ? 'a_moins10' : 'a_moins')} onClick={() => bouger(moins10 ? Math.max(GRAND, valeur - 10) : valeur - 1)}>−</button>
      <input id={id} type="number" inputMode="numeric" min={1} max={max} value={saisie ?? valeur}
        onChange={(e) => { setSaisie(e.target.value); if (Number(e.target.value) >= 1) changer(borner(Number(e.target.value))); }} onBlur={() => setSaisie(null)} />
      <button type="button" aria-label={t(plus10 ? 'a_plus10' : 'a_plus')} onClick={() => bouger(valeur + (plus10 ? 10 : 1))}>+</button>
    </div>
  );
}

/** Les nombres les plus demandés, en un seul appui. */
export const Raccourcis = ({ nombres, choisir }: { nombres: readonly number[]; choisir: (n: number) => void }) => <div className="vite">{nombres.map((n) => <button type="button" key={n} onClick={() => choisir(n)}>{n}</button>)}</div>;

export function Choix({ quantite, pret, changer }: { quantite: number; pret: boolean; changer: (pret: boolean) => void }) {
  const { langue, t } = useLangue();
  return (
    <div className="choix" role="group" aria-label={t('comment')}>
      <button type="button" aria-pressed={!pret} onClick={() => changer(false)}>{enEtat(quantite, false, langue)}</button>
      <button type="button" aria-pressed={pret} onClick={() => changer(true)}>{enEtat(quantite, true, langue)}<small>{t('halal24')}</small></button>
    </div>
  );
}

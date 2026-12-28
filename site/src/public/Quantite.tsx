import { useState } from 'react';
import { useLangue } from '../langue.tsx';
import { enEtat } from './mots.ts';

/** Moins, le nombre, plus. Pendant la frappe le champ peut être vide ; en sortant il reprend une vraie quantité. */
export function Quantite({ id, valeur, changer, pas = 1, max = 100_000 }: { id: string; valeur: number; changer: (n: number) => void; pas?: 1 | 10; max?: number }) {
  const { t } = useLangue();
  const [saisie, setSaisie] = useState<string | null>(null);
  const borner = (n: number): number => Math.max(1, Math.min(max, Math.round(n) || 1));
  const bouger = (n: number) => { setSaisie(null); changer(borner(valeur + n)); };
  return (
    <div className="pas-q">
      <button type="button" aria-label={t(pas === 1 ? 'a_moins' : 'a_moins10')} onClick={() => bouger(-pas)}>−</button>
      <input id={id} type="number" inputMode="numeric" min={1} max={max} value={saisie ?? valeur}
        onChange={(e) => { setSaisie(e.target.value); if (Number(e.target.value) >= 1) changer(borner(Number(e.target.value))); }} onBlur={() => setSaisie(null)} />
      <button type="button" aria-label={t(pas === 1 ? 'a_plus' : 'a_plus10')} onClick={() => bouger(pas)}>+</button>
    </div>
  );
}

export function Choix({ quantite, pret, changer }: { quantite: number; pret: boolean; changer: (pret: boolean) => void }) {
  const { langue, t } = useLangue();
  return (
    <div className="choix" role="group" aria-label={t('comment')}>
      <button type="button" aria-pressed={!pret} onClick={() => changer(false)}>{enEtat(quantite, false, langue)}</button>
      <button type="button" aria-pressed={pret} onClick={() => changer(true)}>{enEtat(quantite, true, langue)}<small>{t('halal24')}</small></button>
    </div>
  );
}

import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Langue } from '../../partage/metier.ts';
import { TEXTES, type CleTexte } from '../../partage/textes.ts';

type Traduire = <C extends CleTexte>(cle: C) => (typeof TEXTES)[C][0 | 1];
interface Valeur { langue: Langue; changer: (l: Langue) => void; t: Traduire }

const CLE = 'vl-langue';
const lire = (): Langue => {
  try { return localStorage.getItem(CLE) === 'wo' ? 'wo' : 'fr'; } catch { return 'fr'; }
};
const Contexte = createContext<Valeur | null>(null);

/** Langue du site public. Le téléphone retient le choix. */
export function FournisseurLangue({ children }: { children: ReactNode }) {
  const [langue, setLangue] = useState<Langue>(lire);
  useEffect(() => { document.documentElement.lang = langue; }, [langue]);
  const changer = useCallback((l: Langue) => {
    setLangue(l);
    try { localStorage.setItem(CLE, l); } catch { /* le choix vaut pour cette visite */ }
  }, []);
  const valeur = useMemo<Valeur>(() => ({ langue, changer, t: ((cle: CleTexte) => TEXTES[cle][langue === 'wo' ? 1 : 0]) as Traduire }), [langue, changer]);
  return <Contexte value={valeur}>{children}</Contexte>;
}

export function useLangue(): Valeur {
  const v = use(Contexte);
  if (!v) throw new Error('useLangue doit être utilisé dans FournisseurLangue');
  return v;
}

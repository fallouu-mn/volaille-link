import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useDonnees } from './Donnees.tsx';
import { entier } from './mots.ts';

/** Un nombre entier à taper. Vide se dit `null`. */
export function Nombre({ valeur, nom, changer, max }: { valeur: number | null; nom: string; changer: (n: number | null) => void; max?: number }) {
  return <input className={max !== undefined && (valeur ?? 0) > max ? 'nu trop' : 'nu'} type="text" inputMode="numeric" autoComplete="off" maxLength={8} aria-label={nom} value={valeur ?? ''} placeholder="0" onFocus={(e) => e.target.select()}
    onChange={(e) => { const t = e.target.value.replace(/\s/g, ''); if (!t) changer(null); else { const n = entier(t); if (n !== null) changer(n); } }} />;
}

/** Deux appuis : le premier montre ce qui va se passer, le deuxième le fait. Le deuxième bouton attend un peu, pour qu'un double appui ne suffise pas. */
export function useDeuxAppuis() {
  const [ouvert, setOuvert] = useState(false);
  const [pret, setPret] = useState(false);
  useEffect(() => {
    if (!ouvert) return;
    const m = setTimeout(() => setPret(true), 500);
    return () => { clearTimeout(m); setPret(false); };
  }, [ouvert]);
  return { ouvert, setOuvert, pret };
}
export function Sur({ children }: { children: ReactNode }) {
  const bloc = useRef<HTMLDivElement>(null);
  const { taire } = useDonnees();
  useEffect(() => { taire(); bloc.current?.scrollIntoView({ block: 'nearest' }); }, [taire]);
  return <div className="sur" ref={bloc}>{children}</div>;
}
export function Volontaire({ texte, question, note, oui, libre, faire }: { texte: string; question: string; note: string; oui: string; libre: boolean; faire: () => void }) {
  const { ouvert, setOuvert, pret } = useDeuxAppuis();
  if (!ouvert || !libre) return <button type="button" className="btn or" disabled={!libre} onClick={() => setOuvert(true)}>{texte}</button>;
  return (
    <Sur>
      <p><b>{question}</b><br />{note}</p>
      <button type="button" className="btn or" disabled={!pret} onClick={() => { setOuvert(false); faire(); }}>{oui}</button>
      <button type="button" className="link" onClick={() => setOuvert(false)}>Pas encore</button>
    </Sur>
  );
}

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { phraseErreur, useDonnees } from './Donnees.tsx';
import { entier } from './mots.ts';

/** Un nombre entier à taper. Vide se dit `null`. */
export function Nombre({ valeur, nom, cle, changer, max }: { valeur: number | null; nom: string; /** Son nom dans le brouillon. */ cle?: string; changer: (n: number | null) => void; max?: number }) {
  return <input className={max !== undefined && (valeur ?? 0) > max ? 'nu trop' : 'nu'} name={cle} type="text" inputMode="numeric" autoComplete="off" maxLength={8} aria-label={nom} value={valeur ?? ''} placeholder="0" onFocus={(e) => e.target.select()}
    onChange={(e) => { const t = e.target.value.replace(/\s/g, ''); if (!t) changer(null); else { const n = entier(t); if (n !== null) changer(n); } }} />;
}

/** Un chiffre à changer sur place. Entrée ou un appui ailleurs l'enregistre ; un refus remet l'ancien. */
export function Chiffre({ valeur, min, nom, enregistrer }: { valeur: number; min: number; nom: string; enregistrer: (n: number) => Promise<unknown> }) {
  const { dire } = useDonnees();
  const [texte, setTexte] = useState<string | null>(null); // null : on montre la valeur du serveur
  const [flash, setFlash] = useState(false);
  const valider = async () => {
    if (texte === null) return;
    const n = entier(texte);
    if (n === null || n < min) { setTexte(null); dire(min ? 'Écrivez un nombre plus grand que zéro.' : 'Écrivez un nombre.'); return; }
    if (n !== valeur) try { await enregistrer(n); setFlash(true); } catch (e) { dire(phraseErreur(e)); }
    setTexte(null);
  };
  return <input className={flash ? 'nu flash' : 'nu'} type="text" inputMode="numeric" aria-label={nom} value={texte ?? String(valeur)} onAnimationEnd={() => setFlash(false)}
    onFocus={(e) => e.target.select()} onChange={(e) => setTexte(e.target.value)} onBlur={() => void valider()} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setTexte(null); }} />;
}

/** Deux appuis : le premier montre ce qui va se passer, le deuxième le fait. Le deuxième bouton attend un peu, pour qu'un double appui ne suffise pas. */
export function useDeuxAppuis(dejaOuvert = false) {
  const [ouvert, setOuvert] = useState(dejaOuvert);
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

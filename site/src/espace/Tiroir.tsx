import { useEffect, useEffectEvent, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useDonnees } from './Donnees.tsx';

/** Panneau de la maquette : à droite sur ordinateur, en bas sur téléphone. Échap ou un appui à côté le ferme. */
export function Tiroir({ titre, fermer, garderBandeau = false, children }: { titre: string; fermer: () => void; /** Ce panneau suit une action : son « Annuler » reste visible. */ garderBandeau?: boolean; children: ReactNode }) {
  const panneau = useRef<HTMLElement>(null);
  const id = useId();
  const { taire, placer } = useDonnees();
  const echap = useEffectEvent((e: KeyboardEvent) => { if (e.key === 'Escape') fermer(); });
  useEffect(() => {
    const cadre = document.querySelector<HTMLElement>('.cadre');
    const avant = document.activeElement as HTMLElement | null;
    const touche = (e: KeyboardEvent) => echap(e);
    if (cadre) cadre.inert = true;
    if (!garderBandeau) taire();
    panneau.current?.focus({ preventScroll: true });
    document.addEventListener('keydown', touche);
    return () => {
      if (cadre) cadre.inert = false;
      document.removeEventListener('keydown', touche);
      if (avant?.isConnected) avant.focus({ preventScroll: true });
    };
  }, [garderBandeau, taire]);
  return createPortal(
    <>
      <div className="fond-t" onClick={fermer} />
      <aside className="tir" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} ref={panneau}>
        <div className="ft"><h2 id={id}>{titre}</h2>
          <button type="button" aria-label="Fermer" onClick={fermer}><svg viewBox="0 0 20 20" stroke="currentColor" strokeWidth={3} strokeLinecap="round" aria-hidden="true"><path d="M3 3l14 14M17 3L3 17" /></svg></button></div>
        {children}
        {/* La place de « Annuler » quand ce panneau est ouvert : dedans, jamais à cheval sur son bord. */}
        <div ref={placer} />
      </aside>
    </>, document.getElementById('tiroirs')!);
}

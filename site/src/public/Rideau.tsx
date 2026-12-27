import { useEffect, useState } from 'react';
import { Logo } from './Dessins.tsx';
import { calme } from './mouvement.ts';

const CLE = 'vl-vu';
export const premiereVisite = (): boolean => { try { return !sessionStorage.getItem(CLE) && !calme(); } catch { return false; } };

/** Le rideau avec le logo, à la première ouverture seulement. Il se lève en moins d'une seconde et ne bloque aucun appui. */
export function Rideau({ premiere }: { premiere: boolean }) {
  const [la, setLa] = useState(premiere);
  useEffect(() => { try { sessionStorage.setItem(CLE, '1'); } catch { /* il se montrera encore une fois */ } }, []);
  return la && <div className="rideau" aria-hidden="true" onAnimationEnd={(e) => { if (e.target === e.currentTarget) setLa(false); }}><Logo /></div>;
}

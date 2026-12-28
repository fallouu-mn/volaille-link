import { useEffect, useState } from 'react';
import { Logo } from './Dessins.tsx';
import { calme } from './mouvement.ts';

export const premiereVisite = (cle = 'vl-vu'): boolean => { try { return !sessionStorage.getItem(cle) && !calme(); } catch { return false; } };

/** Le rideau avec le logo, à la première ouverture seulement : celle du site, puis celle de l'espace de Babacar (`cle`). Il se lève en moins d'une seconde et ne bloque aucun appui. */
export function Rideau({ premiere, cle = 'vl-vu' }: { premiere: boolean; cle?: string }) {
  const [la, setLa] = useState(premiere);
  useEffect(() => { try { sessionStorage.setItem(cle, '1'); } catch { /* il se montrera encore une fois */ } }, [cle]);
  return la && <div className="rideau" aria-hidden="true" onAnimationEnd={(e) => { if (e.target === e.currentTarget) setLa(false); }}><Logo /></div>;
}

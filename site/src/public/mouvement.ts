import { useEffect, useState, type RefObject } from 'react';

/** Le téléphone demande « réduire les animations ». */
export const calme = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Met les mouvements d'une partie en pause dès qu'elle n'est plus à l'écran : la batterie et le processeur se reposent. */
export function usePause(partie: RefObject<Element | null>): void {
  useEffect(() => {
    const e = partie.current;
    if (!e || !('IntersectionObserver' in window)) return;
    const veille = new IntersectionObserver((v) => { e.classList.toggle('dort', !v.at(-1)!.isIntersecting); });
    veille.observe(e);
    return () => veille.disconnect();
  }, [partie]);
}

/** Vrai une fois que la partie a été vue. */
export function useVu(partie: RefObject<Element | null>, marge = '0px 0px -20% 0px'): boolean {
  const [vu, setVu] = useState(false);
  useEffect(() => {
    const e = partie.current;
    if (vu || !e) return;
    if (!('IntersectionObserver' in window)) { setVu(true); return; }
    const veille = new IntersectionObserver((v) => { if (v.some((x) => x.isIntersecting)) setVu(true); }, { rootMargin: marge });
    veille.observe(e);
    return () => veille.disconnect();
  }, [partie, vu, marge]);
  return vu;
}

/** Vrai si le téléphone économise les données ou si le réseau est lent : la carte attend alors qu'on la demande. */
export function economise(reseau = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection): boolean {
  return Boolean(reseau?.saveData) || /2g|3g/.test(reseau?.effectiveType ?? '');
}

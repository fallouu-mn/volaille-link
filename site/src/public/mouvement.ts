import { useEffect, useState, type RefObject } from 'react';

/** Le téléphone demande « réduire les animations ». */
export const calme = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Vrai quand la page a fini de s'afficher, et au plus tôt après `attente` : avant, le dessin reste sur sa première image. */
export function useApres(attente: number): boolean {
  const [pret, setPret] = useState(false);
  useEffect(() => {
    let calmeA = 0;
    const partir = () => setPret(true);
    const minuterie = setTimeout(() => { if ('requestIdleCallback' in window) calmeA = requestIdleCallback(partir, { timeout: 1200 }); else partir(); }, attente);
    return () => { clearTimeout(minuterie); if (calmeA) cancelIdleCallback(calmeA); };
  }, [attente]);
  return pret;
}

/** Vrai sur un écran de téléphone, comme dans nos feuilles de style. */
export function useTelephone(): boolean {
  const [tel, setTel] = useState(() => typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches);
  useEffect(() => {
    const m = matchMedia('(max-width: 760px)'), voir = () => setTel(m.matches);
    m.addEventListener('change', voir);
    return () => m.removeEventListener('change', voir);
  }, []);
  return tel;
}

/** Met les mouvements d'une partie en pause dès qu'elle n'est plus à l'écran : la batterie et le processeur se reposent. Tant que `pret` est faux, rien ne change. */
export function usePause(partie: RefObject<Element | null>, pret = true): void {
  useEffect(() => {
    const e = partie.current;
    if (!e || !pret) return;
    e.classList.remove('dort');
    if (!('IntersectionObserver' in window)) return;
    const veille = new IntersectionObserver((v) => { e.classList.toggle('dort', !v.at(-1)!.isIntersecting); });
    veille.observe(e);
    return () => veille.disconnect();
  }, [partie, pret]);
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

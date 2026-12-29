import { useLayoutEffect, useRef, type RefObject } from 'react';
import { calme } from './mouvement.ts';

/** Jusqu'où le trait est descendu dans l'écran : un peu au-dessus de ce qu'on lit. */
export const pointe = (): number => innerHeight * 0.7;

/** Le trait orange de Babacar continue dans la marge de gauche, là où il n'y a jamais de texte, et finit sur le dernier bouton de l'accueil. */
export function FilMarge() {
  const svg = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const s = svg.current!, page = s.parentElement!, trait = s.querySelector('path')!, fixe = calme();
    let demande = 0, long = 1;
    /** Le fil des avis part de ce trait. Dès qu'il est à l'écran, le trait est descendu jusqu'à lui : on ne voit jamais un trou entre les deux. */
    const jusquou = () => {
      const p = pointe(), y = page.querySelector('.lien-m')?.getBoundingClientRect().top ?? -1;
      return y <= p || y >= innerHeight * 1.3 ? p : y <= innerHeight ? y : p + ((innerHeight * 1.3 - y) / (innerHeight * 0.3)) * (innerHeight - p);
    };
    const avancer = () => { demande = 0; trait.style.strokeDashoffset = String(1 - (fixe ? 1 : Math.max(0, Math.min(1, (jusquou() - page.getBoundingClientRect().top) / long)))); };
    const defiler = () => { demande ||= requestAnimationFrame(avancer); };
    const tracer = () => {
      const p = page.getBoundingClientRect(), b = page.querySelector('.gros .btn')?.getBoundingClientRect(), x = s.clientWidth / 2, r = Math.min(x, 24);
      if (!b || !p.width) return;
      const y = b.top - p.top + b.height / 2;
      trait.setAttribute('d', `M${x} 0V${y - r}Q${x} ${y} ${x + r} ${y}H${b.left}`);
      long = trait.getTotalLength();
      avancer();
    };
    const veille = new ResizeObserver(tracer);
    veille.observe(page);
    addEventListener('scroll', defiler, { passive: true });
    return () => { veille.disconnect(); removeEventListener('scroll', defiler); cancelAnimationFrame(demande); };
  }, []);
  return <svg className="fil marge" ref={svg} aria-hidden="true"><path className="a" pathLength={1} /></svg>;
}

/** Il vient d'en haut, à côté du titre. */
const HAUT = 120;

/**
 * Le même trait, dans la marge du formulaire : il descend jusqu'au premier champ qui manque, et touche le bouton quand tout est rempli.
 * `faits` : les champs obligatoires, dans l'ordre, et s'ils sont bons.
 */
export function FilFormulaire({ formulaire, faits }: { formulaire: RefObject<HTMLFormElement | null>; faits: readonly (readonly [champ: string, bon: boolean])[] }) {
  const svg = useRef<SVGSVGElement>(null), manque = faits.find(([, bon]) => !bon)?.[0] ?? '';
  useLayoutEffect(() => {
    const f = formulaire.current, s = svg.current;
    if (!f || !s) return;
    const [fond, avance] = [...s.querySelectorAll('path')] as [SVGPathElement, SVGPathElement];
    const tracer = () => {
      const h = s.getBoundingClientRect().top, b = f.querySelector('.envoyer')?.getBoundingClientRect(), x = s.clientWidth / 2, r = Math.min(x, 16);
      if (!b) return;
      const y = b.top - h + b.height / 2, champ = f.elements.namedItem(manque) as HTMLElement | null, c = champ?.getBoundingClientRect();
      for (const t of [fond, avance]) t.setAttribute('d', `M${x} ${-HAUT}V${y - r}Q${x} ${y} ${x + r} ${y}H${s.clientWidth}`);
      avance.style.strokeDashoffset = String(c ? 1 - (HAUT + c.top - h + c.height / 2) / avance.getTotalLength() : 0);
    };
    tracer();
    const veille = new ResizeObserver(tracer);
    // Tout ce qui est au-dessus du bouton compte : le rappel « Vous aviez commencé » s'en va, et le formulaire remonte sans changer de taille.
    for (const e of [f, s.parentElement!]) veille.observe(e);
    return () => veille.disconnect();
  }, [formulaire, manque]);
  return <svg className="fil marge" ref={svg} aria-hidden="true"><path /><path className="a" pathLength={1} /></svg>;
}

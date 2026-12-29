import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useLocation, useNavigationType, type Location } from 'react-router';
import { calme } from './mouvement.ts';

type Arrivee = 'deplie' | 'zoom' | 'trait' | 'retour' | 'rien';
const DOUX = 'cubic-bezier(.2,.8,.2,1)';
/** Les durées, en millisecondes. Aucune transition ne dépasse une seconde : tests/transitions.test.ts le vérifie. */
export const DUREES = { trait: 330, deplie: 600, ligne: 30, zoom: 480, retour: 240 } as const;
/** Une transition qui n'est pas finie après ce temps est coupée, et la page s'affiche. */
export const LIMITE = 1200;
export const genre = (vers: string, retour: boolean, carte: boolean): Arrivee => (retour ? 'retour' : vers === '/poulets' ? 'deplie' : vers.startsWith('/offre/') ? (carte ? 'zoom' : 'rien') : 'trait');

/**
 * Les passages d'une page à l'autre. Rend l'adresse à montrer : pendant le tracé vert, l'ancienne page reste un instant.
 * L'adresse change tout de suite, donc un nouvel appui remplace le passage en cours et n'est jamais perdu.
 */
export function useTransitions(page: RefObject<HTMLElement | null>, trait: RefObject<SVGPathElement | null>): Location {
  const vraie = useLocation(), maniere = useNavigationType();
  const [montree, setMontree] = useState(vraie);
  const arrivee = useRef<Arrivee>('rien'), enCours = useRef<Animation[]>([]), carte = useRef<DOMRect | null>(null), ici = useRef(vraie.pathname);

  useEffect(() => {
    // D'où part le zoom : la photo de l'offre touchée.
    const noter = (e: MouseEvent) => { carte.current = (e.target as Element | null)?.closest('.offre')?.querySelector('.img')?.getBoundingClientRect() ?? null; };
    document.addEventListener('click', noter, true);
    return () => document.removeEventListener('click', noter, true);
  }, []);

  const jouer = (e: Element | null | undefined, images: Keyframe[], options: KeyframeAnimationOptions): Animation | undefined => {
    // Un navigateur qui refuse l'animation ne doit pas empêcher la page de s'afficher.
    try {
      const a = e?.animate(images, options);
      if (a) enCours.current.push(a);
      return a;
    } catch { return undefined; }
  };

  const arreter = (l = enCours.current.splice(0)): void => { for (const a of l) { a.onfinish = null; a.cancel(); } };

  useLayoutEffect(() => {
    arreter();
    if (vraie.pathname === montree.pathname) return;
    // La sécurité : téléphone lent, page en arrière-plan, animation perdue… la nouvelle page se montre quand même, sans autre mouvement.
    const garde = setTimeout(() => { arreter(); arrivee.current = 'rien'; setMontree(vraie); }, LIMITE), finir = () => clearTimeout(garde);
    const g = calme() ? 'rien' : genre(vraie.pathname, maniere === 'POP', carte.current !== null);
    arrivee.current = maniere === 'POP' ? 'retour' : g;
    if (g !== 'trait') { setMontree(vraie); return finir; }
    const a = jouer(trait.current, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: DUREES.trait, easing: 'cubic-bezier(.6,0,.4,1)', fill: 'forwards' });
    if (a) a.onfinish = () => setMontree(vraie); else setMontree(vraie);
    return finir;
    // `montree` change à la fin du passage : seul un nouvel appui le relance.
  }, [vraie.pathname]);

  useLayoutEffect(() => {
    // La première moitié du tracé garde l'écran couvert tant qu'elle existe. On l'arrête à la fin de cet effet, quand la deuxième a pris sa place :
    // sinon elle revient après elle, et l'écran reste vert.
    const avant = enCours.current.splice(0);
    try { arriver(); } finally { arreter(avant); }
  }, [montree, page, trait]);

  const arriver = () => {
    if (ici.current === montree.pathname) return;
    const memeFiche = maniere === 'REPLACE' && ici.current.startsWith('/offre/') && montree.pathname.startsWith('/offre/');
    ici.current = montree.pathname;
    // Un autre poids sur la même fiche : rien ne bouge sous le doigt du client.
    if (memeFiche) return;
    const p = page.current, g = arrivee.current, depart = carte.current;
    carte.current = null;
    // Avec le bouton retour, le téléphone retrouve lui-même la bonne hauteur.
    if (g !== 'retour') scrollTo({ top: 0, behavior: 'instant' });
    p?.focus({ preventScroll: true });
    if (!p || calme()) return;
    if (g === 'retour') jouer(p, [{ transform: 'translateX(-28px)', opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: DUREES.retour, easing: DOUX });
    if (g === 'trait') jouer(trait.current, [{ strokeDashoffset: 0 }, { strokeDashoffset: -1 }], { duration: DUREES.trait, easing: 'cubic-bezier(.6,0,.4,1)' });
    if (g === 'deplie') {
      jouer(p, [{ transform: 'translateY(60vh)' }, { transform: 'none' }], { duration: DUREES.deplie, easing: DOUX });
      p.querySelectorAll('.rangs .offre').forEach((e, i) => jouer(e, [{ transform: 'translateY(40vh) rotate(3deg)' }, { transform: 'none' }], { duration: DUREES.deplie, delay: Math.min(i, 5) * DUREES.ligne, easing: DOUX, fill: 'backwards' }));
    }
    const image = p.querySelector<HTMLElement>('.fiche .img');
    if (g === 'zoom' && image && depart) {
      const f = image.getBoundingClientRect(), a = jouer(image, [{ transformOrigin: '0 0', zIndex: 6, transform: `translate(${depart.left - f.left}px, ${depart.top - f.top}px) scale(${depart.width / f.width}, ${depart.height / f.height})` }, { transformOrigin: '0 0', zIndex: 6, transform: 'none' }], { duration: DUREES.zoom, easing: 'cubic-bezier(.5,0,.1,1)' });
      if (a) jouer(p.querySelector('.fiche .d'), [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 160, easing: DOUX, fill: 'backwards' });
    }
  };

  return vraie.pathname === montree.pathname ? vraie : montree;
}

import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Accueil, OffrePublique } from '../../../partage/modeles.ts';
import { appeler } from './reseau.ts';

export interface Contenu { accueil: Accueil; offres: OffrePublique[] }
interface Valeur { contenu: Contenu | null; panne: boolean; charger: () => void }
const Contexte = createContext<Valeur | null>(null);

const FRAIS = 60_000;
/** Une page ouverte demande si Babacar a changé quelque chose. La réponse fait quelques octets et ne touche pas la base. */
const VEILLE = 25_000;
const lireVersion = (): Promise<string | null> => lire<{ version: string }>('/api/public/version').then((v) => v.version, () => null);
const lire = async <T,>(url: string): Promise<T> => {
  const r = await appeler(url);
  if (!r.ok) throw new Error(String(r.status));
  return r.json() as Promise<T>;
};

/** Les stocks et les réglages. Relus quand le client revient sur la page : le stock a pu changer. `depart` sert aux tests. */
export function FournisseurContenu({ children, depart = null }: { children: ReactNode; depart?: Contenu | null }) {
  const [contenu, setContenu] = useState<Contenu | null>(depart);
  const [panne, setPanne] = useState(false);
  const luA = useRef(0);
  const enCours = useRef(false);
  const version = useRef<string | null>(null);
  const charger = useCallback(() => {
    if (enCours.current) return;
    enCours.current = true;
    setPanne(false);
    // La version d'abord : un changement fait pendant la lecture sera vu au tour suivant.
    lireVersion().then(async (v) => {
      const [accueil, offres] = await Promise.all([lire<Accueil>('/api/public/accueil'), lire<OffrePublique[]>('/api/public/offres')]);
      if (v) version.current = v;
      luA.current = Date.now();
      setContenu({ accueil, offres });
    })
      // Un ancien stock reste à l'écran si la connexion se coupe : l'erreur ne se montre que s'il n'y a rien.
      .catch(() => setPanne(true)).finally(() => { enCours.current = false; });
  }, []);
  useEffect(() => {
    charger();
    const veiller = () => { if (document.visibilityState === 'visible') void lireVersion().then((v) => { if (v && v !== version.current) charger(); }); };
    const retour = () => { if (document.visibilityState !== 'visible') return; if (Date.now() - luA.current > FRAIS) charger(); else veiller(); };
    const minuteur = setInterval(veiller, VEILLE);
    document.addEventListener('visibilitychange', retour);
    return () => { clearInterval(minuteur); document.removeEventListener('visibilitychange', retour); };
  }, [charger]);
  const valeur = useMemo(() => ({ contenu, panne, charger }), [contenu, panne, charger]);
  return <Contexte value={valeur}>{children}</Contexte>;
}
export function useContenu(): Valeur {
  const v = use(Contexte);
  if (!v) throw new Error('useContenu doit être utilisé dans FournisseurContenu');
  return v;
}

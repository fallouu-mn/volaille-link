import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';

/** Le formulaire ouvert par-dessus la page. Il est dans l'historique du téléphone : le bouton retour le ferme, sans quitter la page. */
export type Demande =
  | { quoi: 'offre'; offreId: number; quantite: number; pretACuire: boolean; encore?: boolean }
  | { quoi: 'gros'; quantite: number; pretACuire?: boolean; /** Sans type : « Babacar me conseille ». */ typeId?: number | null }
  | { quoi: 'prevenir'; offreId: number };

export function useFeuille(): { demande: Demande | null; ouvrir: (d: Demande) => void; fermer: () => void } {
  const { state, pathname } = useLocation() as { state: { demande?: Demande } | null; pathname: string };
  const aller = useNavigate();
  return {
    demande: state?.demande ?? null,
    ouvrir: useCallback((demande: Demande) => { void aller(pathname, { state: { demande } }); }, [aller, pathname]),
    fermer: useCallback(() => { void aller(-1); }, [aller]),
  };
}

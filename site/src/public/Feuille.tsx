import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';
import type { Occasion } from '../../../partage/modeles.ts';

/** Le formulaire ouvert par-dessus la page. Il est dans l'historique du téléphone : le bouton retour le ferme, sans quitter la page. */
export type Demande =
  | { quoi: 'offre'; offreId: number; quantite: number; pretACuire: boolean; encore?: boolean; occasion?: Occasion | null }
  /** Une demande sans offre choisie, de 1 à 300 poulets et plus. */
  | { quoi: 'libre'; quantite: number; pretACuire?: boolean; /** Sans type : « Babacar me conseille ». */ typeId?: number | null; occasion?: Occasion | null }
  | { quoi: 'prevenir'; offreId: number };

/** Ce que le client a choisi sur l'accueil, et qui l'accompagne jusqu'à la fiche. */
export interface Chemin { quantite?: number; occasion?: Occasion | null }

export function useFeuille(): { demande: Demande | null; ouvrir: (d: Demande) => void; fermer: () => void } {
  const { state, pathname } = useLocation() as { state: { demande?: Demande } | null; pathname: string };
  const aller = useNavigate();
  return {
    demande: state?.demande ?? null,
    ouvrir: useCallback((demande: Demande) => { void aller(pathname, { state: { demande } }); }, [aller, pathname]),
    fermer: useCallback(() => { void aller(-1); }, [aller]),
  };
}

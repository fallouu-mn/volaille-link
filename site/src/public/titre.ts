import { useEffect } from 'react';
import { avecNom } from '../../../partage/pages.ts';
import { useLangue } from '../langue.tsx';

/** Le titre de l'onglet, dans la langue choisie. `google` : le titre français de `partage/pages.ts`, le même que dans la page envoyée par le serveur. */
export function useTitre(titre: string, google?: string): void {
  const { langue } = useLangue(), voulu = avecNom(langue === 'fr' && google ? google : titre);
  useEffect(() => { document.title = voulu; }, [voulu]);
}

import { useEffect } from 'react';
/** Le titre de l'onglet, dans la langue choisie. */
export function useTitre(titre: string): void {
  useEffect(() => { document.title = `${titre} | Volaille Link`; }, [titre]);
}

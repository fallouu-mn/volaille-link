import { remplir } from '../../../partage/textes.ts';
import { useLangue } from '../langue.tsx';
import { useContenu } from './Donnees.tsx';
import { repond } from './mots.ts';

/** Les heures de réponse de Babacar, avec un point vert quand il est là. */
export function Heure() {
  const { t } = useLangue();
  const { contenu } = useContenu();
  if (!contenu) return null;
  const { heureDebut: a, heureFin: b } = contenu.accueil, la = repond(contenu.accueil);
  return <p className={la ? 'heure la' : 'heure'}>{remplir(t(la ? 'h_la' : 'h_non'), { a, b })}</p>;
}

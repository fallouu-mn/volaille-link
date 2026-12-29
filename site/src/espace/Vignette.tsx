import type { OffreEspace, TypePoulet } from '../../../partage/modeles.ts';
import { fondPoulet, Poulet } from '../Poulet.tsx';
import { useDonnees } from './Donnees.tsx';

export const PRIX = 'Votre prix doit être plus haut que celui de l’éleveur.';

/** Comme sur le site : la photo du lot, sinon celle du poulet, sinon le dessin. */
export function Vignette({ offre: o }: { offre: OffreEspace }) {
  const photo = o.photoUrl ?? useDonnees().donnees?.types.find((t) => t.id === o.typeId)?.photoUrl;
  return <span className="vig" style={{ background: fondPoulet(o.typeId, o.stock) }}>{photo ? <img src={photo} alt="" loading="lazy" /> : <Poulet typeId={o.typeId} />}</span>;
}
/** Pourquoi le client ne voit pas ces poulets, dans l'ordre où Babacar doit le corriger. null : il les voit. */
export const pourquoi = (o: OffreEspace, types: readonly TypePoulet[]): 'exemple' | 'eleveur' | 'type' | 'offre' | null =>
  o.exemple ? 'exemple' : !o.eleveurActif ? 'eleveur' : types.find((t) => t.id === o.typeId)?.masque ? 'type' : !o.visible ? 'offre' : null;

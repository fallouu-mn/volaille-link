import { phraseRepartition } from '../../../partage/metier.ts';
import type { OffrePossible } from '../../../partage/modeles.ts';
import { useDonnees } from './Donnees.tsx';
import { Nombre } from './Gestes.tsx';
import { francs, poulets } from './mots.ts';

export function Parts({ offres, parts, quantite, typeId, nomType, changer, repartir, occupe, trop, autreType, exemple }: { offres: OffrePossible[]; parts: Record<number, number>; quantite: number; typeId: number | null; nomType: string | null; exemple: boolean;
  changer: (p: Record<number, number>) => void; repartir: () => void; occupe: boolean; trop: OffrePossible | undefined; autreType: number }) {
  const { donnees } = useDonnees();
  const reparties = Object.values(parts).reduce((t, n) => t + n, 0);
  const seulementExemples = !exemple && donnees?.offres.some((o) => o.exemple);
  return (
    <>
      <h3>Chez quels éleveurs ?</h3>
      {offres.map((o) => (
        <div className="part" key={o.offreId}>
          <span><b>{o.nomEleveur}</b><small>{o.nomType}, {o.stock} disponibles à {francs(o.prixEleveur)}</small></span>
          <Nombre valeur={parts[o.offreId] || null} max={o.stock} nom={`Quantité chez ${o.nomEleveur}, ${o.nomType}`} changer={(n) => { const p = { ...parts }; if (n) p[o.offreId] = n; else delete p[o.offreId]; changer(p); }} />
        </div>
      ))}
      {!offres.length && <p className="note">Aucun poulet disponible pour le moment.{seulementExemples && ' Les poulets d’exemple ne servent pas aux vraies commandes.'}</p>}
      <p className={reparties === quantite && !trop ? 'somme' : 'somme non'} role="status">{trop ? `${trop.nomEleveur} n’a que ${poulets(trop.stock)}` : phraseRepartition(quantite, reparties)}</p>
      {autreType > 0 && <p className="avertit">Attention : {poulets(autreType)} d’un autre type que « {nomType} ». Prévenez le client.</p>}
      {offres.length > 0 && <div className="sec"><button type="button" disabled={occupe || typeId === null} onClick={repartir}>Répartir pour moi</button></div>}
      {typeId === null && <p className="note">Le client n’a pas choisi de type. Choisissez-le avec « Modifier », ou remplissez les parts vous-même.</p>}
    </>
  );
}

import { phraseRepartition } from '../../../partage/metier.ts';
import type { OffrePossible } from '../../../partage/modeles.ts';
import { memePoids } from '../../../partage/poids.ts';
import { useDonnees } from './Donnees.tsx';
import { Nombre } from './Gestes.tsx';
import { francs, poulets } from './mots.ts';

export function Parts({ offres, parts, quantite, typeId, nomType, poids, changer, repartir, occupe, trop, autreType, exemple }: { offres: OffrePossible[]; parts: Record<number, number>; quantite: number; typeId: number | null; nomType: string | null; /** Celui que le client a choisi. */ poids: string | null; exemple: boolean;
  changer: (p: Record<number, number>) => void; repartir: () => void; occupe: boolean; trop: OffrePossible | undefined; autreType: number }) {
  const { donnees } = useDonnees();
  const reparties = Object.values(parts).reduce((t, n) => t + n, 0);
  // Le bon type, mais pas le poids choisi : le client doit être d'accord.
  const autrePoids = !poids ? 0 : offres.reduce((t, o) => t + (o.typeId === typeId && !memePoids(o.poids, poids) ? parts[o.offreId] ?? 0 : 0), 0);
  const seulementExemples = !exemple && donnees?.offres.some((o) => o.exemple);
  return (
    <>
      <h3>Chez quels éleveurs ?</h3>
      {offres.map((o) => (
        <div className="part" key={o.offreId}>
          <span><b>{o.nomEleveur}</b><small>{o.nomType}{o.poids && ` ${o.poids}`}, {o.stock} disponibles à {francs(o.prixEleveur)}</small></span>
          <Nombre valeur={parts[o.offreId] || null} max={o.stock} nom={`Quantité chez ${o.nomEleveur}, ${o.nomType}${o.poids ? ` ${o.poids}` : ''}`} changer={(n) => { const p = { ...parts }; if (n) p[o.offreId] = n; else delete p[o.offreId]; changer(p); }} />
        </div>
      ))}
      {!offres.length && <p className="note">Aucun poulet disponible pour le moment.{seulementExemples && ' Les poulets d’exemple ne servent pas aux vraies commandes.'}</p>}
      <p className={reparties === quantite && !trop ? 'somme' : 'somme non'} role="status">{trop ? `${trop.nomEleveur} n’a que ${poulets(trop.stock)}` : phraseRepartition(quantite, reparties)}</p>
      {autreType > 0 && <p className="avertit">Attention : {poulets(autreType)} d’un autre type que « {nomType} ». Prévenez le client.</p>}
      {autrePoids > 0 && <p className="avertit">Attention : {poulets(autrePoids)} d’un autre poids que « {poids} ». Demandez au client s’il est d’accord.</p>}
      {offres.length > 0 && <div className="sec"><button type="button" disabled={occupe || typeId === null} onClick={repartir}>Répartir pour moi</button></div>}
      {typeId === null && <p className="note">Le client n’a pas choisi de type. Choisissez-le avec « Modifier », ou remplissez les parts vous-même.</p>}
    </>
  );
}

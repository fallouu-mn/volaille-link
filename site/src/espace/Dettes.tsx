import { estFixe, jourDakar, joursEntre, lienWhatsApp } from '../../../partage/metier.ts';
import type { Dette } from '../../../partage/modeles.ts';
import { useDonnees } from './Donnees.tsx';
import { compte, francs } from './mots.ts';

const quand = (livreeLe: string): string => { const n = joursEntre(jourDakar(new Date(livreeLe)), jourDakar()); return n > 0 ? `livré il y a ${compte(n, 'jour')}` : 'livré aujourd’hui'; };

/** Une ligne de « On vous doit encore ». Le message est prêt dans WhatsApp : c'est Babacar qui l'envoie. */
export function LigneDette({ dette: d }: { dette: Dette }) {
  const { ouvrir } = useDonnees();
  return (
    <div className="li"><button type="button" className="m" onClick={() => ouvrir(d.id)}><b>{d.nom}</b><small>{francs(d.reste)}, {quand(d.livreeLe)}</small></button>
      {d.telephone && (estFixe(d.telephone) ? <a className="bt d" href={`tel:${d.telephone}`} aria-label={`Appeler ${d.nom}`}>Appeler</a>
        : <a className="bt d" href={lienWhatsApp(d.telephone, d.message)} target="_blank" rel="noopener noreferrer" aria-label={`Lui écrire : ${d.nom}, sur WhatsApp`}>Lui écrire</a>)}</div>
  );
}

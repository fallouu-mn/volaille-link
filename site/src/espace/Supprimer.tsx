import { useState } from 'react';
import type { AvantSuppression, Fait } from '../../../partage/modeles.ts';
import { appeler } from './api.ts';
import { phraseErreur, useDonnees, useLecture } from './Donnees.tsx';
import { Sur, useDeuxAppuis } from './Gestes.tsx';

/**
 * Le même « Supprimer » partout : d'abord ce qui va se passer, dit par le serveur, puis un deuxième appui sur le bouton rouge.
 * Une commande en cours qui l'empêche s'ouvre d'ici.
 */
export function Supprimer({ quoi, id, ceci, question, fait, fin }: { quoi: 'offres' | 'eleveurs' | 'types' | 'commandes'; id: number; /** « cet éleveur » */ ceci: string; question: string; fait: string; fin: () => void }) {
  const { ouvert, setOuvert } = useDeuxAppuis();
  if (!ouvert) return <div className="sec"><button type="button" className="non" onClick={() => setOuvert(true)}>Supprimer {ceci}</button></div>;
  return <Confirmer quoi={quoi} id={id} question={question} fait={fait} fin={fin} retour={() => setOuvert(false)} />;
}

function Confirmer({ quoi, id, question, fait, fin, retour }: { quoi: string; id: number; question: string; fait: string; fin: () => void; retour: () => void }) {
  const { faire, dire, ouvrir } = useDonnees();
  // Une fois la demande partie, on ne relit plus : ça n'existe plus.
  const [parti, setParti] = useState<AvantSuppression | null>(null);
  const lecture = useLecture<AvantSuppression>(parti ? null : `/espace/${quoi}/${id}/suppression`), a = parti ?? lecture.valeur;
  if (!a) return <Sur>{lecture.panne ? <p role="alert">{lecture.panne}</p> : <p aria-busy="true">Un instant…</p>}<button type="button" className="link" onClick={retour}>Retour</button></Sur>;
  if (!a.possible) return (
    <Sur>
      <p><b>Pas encore possible.</b><br />{a.phrase}</p>
      {a.commandes.map((c) => <div className="sec" key={c.id}><button type="button" onClick={() => ouvrir(c.id)}>Ouvrir {c.reference}, {c.nom}</button></div>)}
      <button type="button" className="link" onClick={retour}>Retour</button>
    </Sur>
  );
  const supprimer = () => {
    setParti(a);
    faire(fait, () => appeler<Fait>(`/espace/${quoi}/${id}/supprimer`, 'POST')).then(fin, (e: unknown) => { setParti(null); dire(phraseErreur(e)); });
  };
  return <DeuxiemeAppui question={question} phrase={a.phrase} occupe={parti !== null} faire={supprimer} retour={retour} />;
}

/** Le bouton rouge attend un peu : un double appui ne suffit pas. */
export function DeuxiemeAppui({ question, phrase, occupe = false, faire, retour }: { question: string; phrase: string; occupe?: boolean; faire: () => void; retour: () => void }) {
  const { pret } = useDeuxAppuis(true);
  return (
    <Sur>
      <p><b>{question}</b><br />{phrase}</p>
      <button type="button" className="btn rouge" disabled={!pret || occupe} onClick={faire}>Oui, supprimer</button>
      <button type="button" className="link" onClick={retour}>Non, garder</button>
    </Sur>
  );
}

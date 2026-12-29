import { useState } from 'react';
import type { AEffacer, ClientEspace, Fait } from '../../../partage/modeles.ts';
import { appeler } from './api.ts';
import { Attente, phraseErreur, useDonnees, useLecture } from './Donnees.tsx';
import { Sur, useDeuxAppuis } from './Gestes.tsx';
import { numero } from './mots.ts';
import { Tiroir } from './Tiroir.tsx';

const ligne = (quoi: string, valeurs: string[]) => valeurs.length > 0 && <div><dt>{quoi}</dt><dd>{valeurs.join(', ')}</dd></div>;

/** Un client demande qu'on l'efface. D'abord ce qui part et ce qui reste, puis deux appuis : il n'y a pas d'« Annuler ». */
export function Effacer({ client: c, retour, fermer }: { client: ClientEspace; retour: () => void; fermer: () => void }) {
  // Une fois la demande partie, on ne relit plus ce client : il n'existe plus.
  const [parti, setParti] = useState<AEffacer | null>(null);
  const [fait, setFait] = useState(false);
  const [aSupprimer, setASupprimer] = useState<number[]>([]);
  const lecture = useLecture<AEffacer>(parti ? null : `/espace/clients/${c.id}/effacement`), l = parti ?? lecture.valeur;
  const { faire, dire } = useDonnees();
  const { ouvert, setOuvert, pret } = useDeuxAppuis();
  if (!l) return <Tiroir titre="Supprimer ce client" fermer={fermer}><Attente lecture={lecture} /></Tiroir>;
  const effacer = () => {
    setOuvert(false);
    setParti(l);
    faire('Client supprimé', () => appeler<Fait>(`/espace/clients/${c.id}/effacer`, 'POST', { avisASupprimer: aSupprimer.filter((id) => l.avis.some((a) => a.id === id)) }))
      .then(() => setFait(true), (e: unknown) => { setParti(null); dire(phraseErreur(e)); });
  };
  if (fait) return (
    <Tiroir garderBandeau titre="C’est supprimé" fermer={fermer}>
      <p className="avertit">Pensez à supprimer aussi son contact et votre discussion WhatsApp.</p>
      <p className="note">Le site ne peut pas le faire à votre place.</p>
      <button type="button" className="btn" onClick={fermer}>J’ai compris</button>
    </Tiroir>
  );
  if (l.empechements.length) return (
    <Tiroir titre="Pas encore possible" fermer={fermer}>
      <p>On peut supprimer {c.nom} une fois ses commandes finies et l’argent réglé.</p>
      {l.empechements.map((x) => <p className="avertit" key={x}>{x}</p>)}
      <button type="button" className="btn" onClick={retour}>Voir ses commandes</button>
    </Tiroir>
  );
  return (
    <Tiroir titre="Supprimer ce client" fermer={fermer}>
      <h3>Ce qui disparaît</h3>
      <dl className="efface">{ligne('Nom', l.noms)}{ligne('Numéro', [numero(l.numero)])}{ligne('Lieu', l.lieux)}{l.attentes > 0 && ligne('« Prévenez-moi »', [String(l.attentes)])}</dl>
      <h3>Ce qui reste</h3>
      <p>{l.commandes.length ? `Les quantités et les montants de ses commandes (${l.commandes.join(', ')}), sans son nom. Vos bénéfices ne changent pas.` : 'Rien d’autre.'}</p>
      {l.avis.map((a) => (
        <div className="avertit" key={a.id}>
          <p>{a.memeNom ? 'Un avis ajouté sans commande porte le même nom :' : 'Son avis reste, sans son nom :'}</p>
          <blockquote className="mots">«&nbsp;{a.texte}&nbsp;»</blockquote>
          <label className="co"><input className="int" type="checkbox" checked={aSupprimer.includes(a.id)} onChange={(e) => setASupprimer((x) => (e.target.checked ? [...x, a.id] : x.filter((id) => id !== a.id)))} />{a.memeNom ? 'Il est de lui : le supprimer aussi' : 'Supprimer aussi son avis'}</label>
        </div>
      ))}
      {ouvert ? <Sur><p><b>Supprimer {c.nom}{aSupprimer.length > 0 && ' et son avis'} ?</b><br />C’est définitif : personne ne pourra le retrouver.</p><button type="button" className="btn rouge" disabled={!pret} onClick={effacer}>Oui, supprimer</button><button type="button" className="link" onClick={() => setOuvert(false)}>Non, le garder</button></Sur>
        : <><button type="button" className="btn rouge" disabled={parti !== null} onClick={() => setOuvert(true)}>Supprimer ce client</button><button type="button" className="link" onClick={retour}>Retour à sa fiche</button></>}
    </Tiroir>
  );
}

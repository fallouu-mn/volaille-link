import type { AEffacer, ClientEspace, Fait } from '../../../partage/modeles.ts';
import { appeler } from './api.ts';
import { Attente, phraseErreur, useDonnees, useLecture } from './Donnees.tsx';
import { Sur, useDeuxAppuis } from './Gestes.tsx';
import { numero } from './mots.ts';
import { Tiroir } from './Tiroir.tsx';

const ligne = (quoi: string, valeurs: string[]) => valeurs.length > 0 && <div><dt>{quoi}</dt><dd>{valeurs.join(', ')}</dd></div>;

/** Un client demande qu'on l'efface. D'abord ce qui part et ce qui reste, puis deux appuis : il n'y a pas d'« Annuler ». */
export function Effacer({ client: c, retour, fermer }: { client: ClientEspace; retour: () => void; fermer: () => void }) {
  const lecture = useLecture<AEffacer>(`/espace/clients/${c.id}/effacement`), l = lecture.valeur;
  const { faire, dire } = useDonnees();
  const { ouvert, setOuvert, pret } = useDeuxAppuis();
  const effacer = () => { setOuvert(false); faire('Client effacé', () => appeler<Fait>(`/espace/clients/${c.id}/effacer`, 'POST')).then(fermer, (e: unknown) => { dire(phraseErreur(e)); lecture.relire(); }); };
  if (!l) return <Tiroir titre="Effacer ce client" fermer={fermer}><Attente lecture={lecture} /></Tiroir>;
  if (l.empechements.length) return (
    <Tiroir titre="Pas encore possible" fermer={fermer}>
      <p>On peut effacer {c.nom} une fois ses commandes finies et l’argent réglé.</p>
      {l.empechements.map((x) => <p className="avertit" key={x}>{x}</p>)}
      <button type="button" className="btn" onClick={retour}>Voir ses commandes</button>
    </Tiroir>
  );
  return (
    <Tiroir titre="Effacer ce client" fermer={fermer}>
      <h3>Ce qui disparaît</h3>
      <dl className="efface">{ligne('Nom', l.noms)}{ligne('Numéro', [numero(l.numero)])}{ligne('Lieu', l.lieux)}{l.attentes > 0 && ligne('« Prévenez-moi »', [String(l.attentes)])}</dl>
      <h3>Ce qui reste</h3>
      <p>{l.commandes.length ? `Les quantités et les montants de ses commandes (${l.commandes.join(', ')}), sans son nom. Vos bénéfices ne changent pas.` : 'Rien d’autre.'}</p>
      {l.avis.length > 0 && <><p className="avertit">Son avis reste, sans son nom. Relisez ses mots : s’ils disent qui c’est, supprimez-le dans « Avis ».</p>{l.avis.map((a, i) => <blockquote className="mots" key={i}>{a}</blockquote>)}</>}
      {l.avisMemeNom > 0 && <p className="avertit">Un avis ajouté sans commande porte le même nom. S’il est de lui, supprimez-le dans « Avis ».</p>}
      {ouvert ? <Sur><p><b>Effacer {c.nom} ?</b><br />C’est définitif : personne ne pourra le retrouver.</p><button type="button" className="btn or" disabled={!pret} onClick={effacer}>Oui, effacer</button><button type="button" className="link" onClick={() => setOuvert(false)}>Non, le garder</button></Sur>
        : <><button type="button" className="btn or" onClick={() => setOuvert(true)}>Effacer ce client</button><button type="button" className="link" onClick={retour}>Retour à sa fiche</button></>}
    </Tiroir>
  );
}

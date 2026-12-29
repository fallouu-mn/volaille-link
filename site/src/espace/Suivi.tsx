import { useCallback, useState } from 'react';
import { estFixe } from '../../../partage/metier.ts';
import type { ClientEspace, LesClients, ListeCommandes } from '../../../partage/modeles.ts';
import { LigneCommande } from './Commandes.tsx';
import { Attente, useLecture } from './Donnees.tsx';
import { Effacer } from './Effacer.tsx';
import { accord, nomGenre, numero, poulets, useAOuvrir } from './mots.ts';
import { Tiroir } from './Tiroir.tsx';

export function Clients() {
  const lecture = useLecture<LesClients>('/espace/clients'), l = lecture.valeur;
  const [ouvert, setOuvert] = useState<ClientEspace | null>(null);
  useAOuvrir(l?.clients, setOuvert);
  const fermer = useCallback(() => setOuvert(null), []);
  return (
    <>
      <div className="tt"><h1>Clients</h1></div>
      {!l ? <Attente lecture={lecture} /> : (<>
        <div className="bloc">
          {l.clients.map((c) => (
            <button type="button" className="rg" key={c.id} onClick={() => setOuvert(c)}>
              <span className="m"><b>{c.nom}</b><small>{nomGenre(c.genre)}, {numero(c.telephone)}<br />{c.lieu}</small></span>
              <span className="dr"><b>{c.commandes} commande{c.commandes > 1 ? 's' : ''}</b><small>{poulets(c.poulets)}</small></span>
            </button>
          ))}
          {!l.clients.length && <p className="vide-e">Aucun client pour le moment. Ils arrivent ici avec leur première commande.</p>}
        </div>
        {l.effaces > 0 && <p className="note">{l.effaces} {accord(l.effaces, 'client')} {accord(l.effaces, 'effacé')}</p>}
      </>)}
      {ouvert && <Historique client={ouvert} fermer={fermer} />}
    </>
  );
}

function Historique({ client: c, fermer }: { client: ClientEspace; fermer: () => void }) {
  const lecture = useLecture<ListeCommandes>(`/espace/commandes?client=${c.id}`);
  const [effacer, setEffacer] = useState(false);
  if (effacer) return <Effacer client={c} retour={() => setEffacer(false)} fermer={fermer} />;
  return (
    <Tiroir titre={c.nom} fermer={fermer}>
      <p>{nomGenre(c.genre)}{', '}<a className="tel" href={`tel:${c.telephone}`}>{numero(c.telephone)}</a>{c.exemple && <small className="note"><br />Client d’exemple</small>}</p>
      {!estFixe(c.telephone) && <a className="btn" href={`https://wa.me/${c.telephone.slice(1)}`} target="_blank" rel="noopener noreferrer">Écrire sur WhatsApp</a>}
      <h3>Ses commandes</h3>
      <div className="dans-t">{lecture.valeur ? lecture.valeur.commandes.map((x) => <LigneCommande key={x.id} commande={x} avant={fermer} />) : <Attente lecture={lecture} />}</div>
      <div className="sec"><button type="button" className="non" onClick={() => setEffacer(true)}>Supprimer ce client</button></div>
    </Tiroir>
  );
}

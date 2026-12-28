import { useCallback, useState } from 'react';
import { estFixe, jourDakar } from '../../../partage/metier.ts';
import type { Benefices as LesBenefices, ClientEspace, ListeCommandes } from '../../../partage/modeles.ts';
import { LigneCommande } from './Commandes.tsx';
import { Attente, useDonnees, useLecture } from './Donnees.tsx';
import { Effacer } from './Effacer.tsx';
import { enMois, francs, leJour, nomGenre, numero, poulets, useAOuvrir } from './mots.ts';
import { Tiroir } from './Tiroir.tsx';

const decaler = (mois: string, pas: number): string => { const [a = 0, m = 1] = mois.split('-').map(Number); return new Date(Date.UTC(a, m - 1 + pas, 1)).toISOString().slice(0, 7); };

export function Benefices() {
  const { ouvrir } = useDonnees();
  const ceMois = jourDakar().slice(0, 7);
  const [mois, setMois] = useState(ceMois);
  const lecture = useLecture<LesBenefices>(`/espace/benefices?mois=${mois}`), b = lecture.valeur;
  const plusGros = Math.max(1, ...(b?.parEleveur.map((e) => e.gagne) ?? []));
  return (
    <>
      <div className="tt"><h1>Bénéfices</h1></div>
      <div className="mois" role="group" aria-label="Mois">
        <button type="button" onClick={() => setMois(decaler(mois, -1))} aria-label="Mois précédent">‹</button><b aria-live="polite">{enMois(mois)}</b><button type="button" onClick={() => setMois(decaler(mois, 1))} disabled={mois >= ceMois} aria-label="Mois suivant">›</button>
      </div>
      {!b ? <Attente lecture={lecture} /> : (
        <>
          <div className="une"><div><p className={b.gagne < 0 ? 'gros-n perte' : 'gros-n'}>{francs(b.gagne)}</p><p>gagnés sur {poulets(b.poulets)} livrés ce mois-là, transport déduit</p></div>
            {b.resteAEncaisser > 0 && <p><b>{francs(b.resteAEncaisser)}</b><br />reste à encaisser, tous les mois ensemble</p>}</div>
          {b.commandes.length === 0 && <div className="bloc premier"><p className="vide-e">Aucune commande livrée ce mois-là. Une commande compte à partir de sa livraison.</p></div>}
          {b.parEleveur.length > 0 && <><h2>Par éleveur</h2><div className="bloc barres">{b.parEleveur.map((e) => <div className="barre-b" key={e.eleveurId}><span>{e.nom}, {e.zone}</span><i style={{ width: `${Math.max(0, (e.gagne / plusGros) * 100)}%` }} /><b className={e.gagne < 0 ? 'perte' : undefined}>{francs(e.gagne)}</b></div>)}</div></>}
          {b.commandes.length > 0 && <><h2>Par commande</h2><div className="bloc">{b.commandes.map((c) => (
            <button type="button" className="rg" key={c.id} onClick={() => ouvrir(c.id)}><span className="m"><b>{c.nom}</b><small>{poulets(c.quantite)}, livrée le {leJour(c.livreeLe!)}</small></span><span className="dr"><b className={c.marge < 0 ? 'perte' : undefined}>{francs(c.marge)}</b>{c.reste > 0 && <small>Reste {francs(c.reste)}</small>}</span></button>
          ))}</div></>}
        </>
      )}
    </>
  );
}

export function Clients() {
  const lecture = useLecture<ClientEspace[]>('/espace/clients');
  const [ouvert, setOuvert] = useState<ClientEspace | null>(null);
  useAOuvrir(lecture.valeur, setOuvert);
  const fermer = useCallback(() => setOuvert(null), []);
  return (
    <>
      <div className="tt"><h1>Clients</h1></div>
      {!lecture.valeur ? <Attente lecture={lecture} /> : (
        <div className="bloc">
          {lecture.valeur.map((c) => (
            <button type="button" className="rg" key={c.id} onClick={() => setOuvert(c)}>
              <span className="m"><b>{c.nom}</b><small>{nomGenre(c.genre)}{c.telephone && `, ${numero(c.telephone)}`}<br />{c.lieu}</small></span>
              <span className="dr"><b>{c.commandes} commande{c.commandes > 1 ? 's' : ''}</b><small>{poulets(c.poulets)}</small></span>
            </button>
          ))}
          {!lecture.valeur.length && <p className="vide-e">Aucun client pour le moment. Ils arrivent ici avec leur première commande.</p>}
        </div>
      )}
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
      <p>{nomGenre(c.genre)}{c.telephone && <>, <a className="tel" href={`tel:${c.telephone}`}>{numero(c.telephone)}</a></>}{c.exemple && <small className="note"><br />Client d’exemple</small>}</p>
      {!c.telephone && <p className="note">Ce client a demandé d’effacer son nom et son numéro.</p>}
      {c.telephone && !estFixe(c.telephone) && <a className="btn" href={`https://wa.me/${c.telephone.slice(1)}`} target="_blank" rel="noopener noreferrer">Écrire sur WhatsApp</a>}
      <h3>Ses commandes</h3>
      <div className="dans-t">{lecture.valeur ? lecture.valeur.commandes.map((x) => <LigneCommande key={x.id} commande={x} avant={fermer} />) : <Attente lecture={lecture} />}</div>
      {c.telephone && <div className="sec"><button type="button" className="non" onClick={() => setEffacer(true)}>Effacer ce client</button></div>}
    </Tiroir>
  );
}

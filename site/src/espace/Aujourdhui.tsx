import { useState } from 'react';
import { Link } from 'react-router';
import { aVerifier as estAVerifier, jourDakar } from '../../../partage/metier.ts';
import type { CommandeEspace, Fait, OffreEspace } from '../../../partage/modeles.ts';
import { nomOccasion } from '../../../partage/textes.ts';
import { appeler } from './api.ts';
import { APrevenir, attendent } from './APrevenir.tsx';
import { LigneCommande } from './Commandes.tsx';
import { Attente, phraseErreur, useDonnees } from './Donnees.tsx';
import { accord, arrives, ditJour, enMois, francs, quoiTout } from './mots.ts';
import { Chiffre } from './Gestes.tsx';
import { Vignette } from './Stocks.tsx';

const Bloc = ({ titre, commandes }: { titre: string; commandes: CommandeEspace[] }) => commandes.length > 0 && (
  <><h2>{titre}</h2><div className="bloc">{commandes.map((c) => <LigneCommande key={c.id} commande={c} />)}</div></>
);

/** D'abord ce qui demande un geste, dans l'ordre où il presse. Ensuite ce qui est calme, une ligne par partie. L'argent à la fin. */
export function Aujourdhui() {
  const { donnees, ouvrir, faire, fixer, dire } = useDonnees();
  const [retour, setRetour] = useState<OffreEspace | null>(null);
  const heure = new Date().getUTCHours(); // l'heure de Dakar
  const salut = <div className="tt"><h1>{heure < 18 ? 'Bonjour' : 'Bonsoir'} Babacar</h1></div>;
  if (!donnees) return <>{salut}<Attente /></>;
  const { demandes: [premiere, ...autres], aConfirmer, aLivrer, aRegler, enAttente, gagneCeMois, resteAEncaisser } = donnees.aujourdhui;
  const aVerifier = donnees.offres.filter((o) => estAVerifier(o));
  const deRetour = donnees.offres.filter((o) => o.attentes > 0 && o.enVente);
  const comptes = donnees.offres.filter((o) => o.disponibleLe && o.compteLe);
  const calme = [!premiere && 'Toutes les demandes ont une réponse.', !aLivrer.length && 'Aucune livraison prévue aujourd’hui.', !aVerifier.length && 'Tous les stocks sont vérifiés.'].filter((x) => x !== false);
  const bon = (o: OffreEspace) => { faire('Stock vérifié', () => appeler<Fait>(`/espace/offres/${o.id}/verifier`, 'POST')).catch((e: unknown) => dire(phraseErreur(e))); };
  return (
    <>
      {salut}
      {premiere && (
        <div className="une"><div><h2>{premiere.nom} attend votre prix</h2><p>{quoiTout(premiere)}, livraison à {premiere.lieu}, {ditJour(premiere.dateSouhaitee)}{premiere.occasion && <><br />Occasion : {nomOccasion(premiere.occasion, 'fr')}</>}</p></div>
          <button type="button" className="btn" onClick={() => ouvrir(premiere.id)}>Donner le prix</button></div>
      )}
      <Bloc titre="Autres demandes" commandes={autres} />
      {comptes.length > 0 && <><h2>Arrivages à régler</h2><div className="bloc">{comptes.map((o) => (
        <div className="rg" key={o.id}><Vignette offre={o} /><span className="m"><b>{o.nomType}</b><small>{o.nomEleveur}, {arrives(o.arrives!)} sur {o.prevus} {accord(o.prevus ?? 0, 'annoncé')}<br />{o.gardes ? `${o.gardes} ${accord(o.gardes, 'réservé')} à régler` : 'Nouvelle date ou fin à donner'}</small></span>
          <span className="act"><Link to="/espace/stocks" state={{ ouvrir: o.id }}>Régler</Link></span></div>
      ))}</div></>}
      <Bloc titre="À régler avec le client" commandes={aRegler} />
      <Bloc titre="Avance reçue, il manque des poulets" commandes={aConfirmer} />
      <Bloc titre="À livrer aujourd’hui" commandes={aLivrer} />
      {deRetour.length > 0 && <><h2>Clients à prévenir</h2><div className="bloc">{deRetour.map((o) => (
        <div className="rg" key={o.id}><Vignette offre={o} /><span className="m"><b>{o.stock} × {o.nomType}</b><small>{o.nomEleveur}, de nouveau sur le site<br />{attendent(o.attentes)} ces poulets</small></span>
          <span className="act"><button type="button" className="ok" onClick={() => setRetour(o)}>Prévenir</button></span></div>
      ))}</div></>}
      {retour && <APrevenir offre={donnees.offres.find((o) => o.id === retour.id) ?? retour} fermer={() => setRetour(null)} />}
      {aVerifier.length > 0 && <><h2 id="a-verifier">{'Ces stocks sont-\u2060ils toujours bons\u00a0?'}</h2><p className="note haut">Touchez « Toujours bon », ou changez le chiffre.</p><div className="bloc">{aVerifier.map((o) => (
        <div className="rg" key={o.id}><Vignette offre={o} /><span className="m"><b>{o.stock} × {o.nomType}</b><small>{o.nomEleveur}, {o.zone}{o.disponibleLe && <><br />Ils devaient arriver : à confirmer</>}</small></span>
          <span className="act">{!o.disponibleLe && <button type="button" className="ok" onClick={() => bon(o)}>Toujours bon</button>}{o.disponibleLe ? <Link to="/espace/stocks">Changer</Link> : <Chiffre valeur={o.stock} min={0} nom={`Stock, ${o.nomType}, ${o.nomEleveur}`} enregistrer={(n) => fixer(o.id, n)} />}</span></div>
      ))}</div></>}
      <Bloc titre="Réservées, poulets pas encore arrivés" commandes={enAttente.filter((c) => !comptes.some((o) => o.id === c.reserveeSurId))} />
      {calme.length > 0 && <ul className="calme">{calme.map((x) => <li key={x}>{x}</li>)}</ul>}
      <h2>Bénéfice de {enMois(jourDakar().slice(0, 7))}</h2>
      <div className="bloc gain"><p className={gagneCeMois < 0 ? 'gros-n perte' : 'gros-n'}>{francs(gagneCeMois)}</p><p className="note">Commandes livrées ce mois-ci, transport déduit.{resteAEncaisser > 0 && <><br /><b>Reste à encaisser : {francs(resteAEncaisser)}</b></>}</p><Link className="link" to="/espace/benefices">Voir le détail</Link></div>
    </>
  );
}

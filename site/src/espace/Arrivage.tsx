import { useEffect, useState, type FormEvent } from 'react';
import { estFixe, etatOffre, lienWhatsApp, messageNouvelleDate } from '../../../partage/metier.ts';
import type { Arrivee as Arrive, CommandeChangee, CommandeEspace, Fait, OffreEspace, ReservationsArrivage } from '../../../partage/modeles.ts';
import { appeler } from './api.ts';
import { Formulaire } from './Brouillon.tsx';
import { Etiquette, LigneCommande } from './Commandes.tsx';
import { Attente, phraseErreur, useDonnees, useEnvoi, useLecture } from './Donnees.tsx';
import { accord, arrives, demain, enDate, entier, francs, poulets } from './mots.ts';
import { Tiroir } from './Tiroir.tsx';

const commandes = (n: number): string => `${n} commande${n > 1 ? 's' : ''}`;
const aRegler = (n: number): string => `${n} réservation${n > 1 ? 's' : ''} à régler`;
const direArrivee = (r: Arrive): string => {
  if (r.aDecider) return `${r.confirmees ? `${commandes(r.confirmees)} confirmée${r.confirmees > 1 ? 's' : ''}, ` : 'Arrivée notée, '}${aRegler(r.aDecider)}`;
  if (!r.offre.arrives) return 'C’est noté : aucun poulet arrivé';
  return `${r.confirmees ? `${commandes(r.confirmees)} confirmée${r.confirmees > 1 ? 's' : ''}, ` : ''}${r.offre.stock} disponible${r.offre.stock > 1 ? 's' : ''} sur le site`;
};

/** Babacar compte les poulets arrivés. Zéro est une réponse : rien n'est venu. */
export function Arrivee({ offre: o, fermer, regler, changerDate }: { offre: OffreEspace; fermer: () => void; regler: () => void; changerDate: () => void }) {
  const { faire } = useDonnees();
  const [reste, setReste] = useState(false); // il reste quelque chose à décider : la suite s'ouvre toute seule
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(() => {}, `arrivee-${o.id}`);
  const [nombre, setNombre] = useState(String(o.stock));
  useEffect(() => { document.querySelector<HTMLInputElement>('#nombre-arrives')?.select(); }, []);
  useEffect(() => { if (reste) regler(); }, [regler, reste]);
  const n = entier(nombre), enAvance = etatOffre(o.disponibleLe, o.stockVerifieLe).etat === 'ARRIVAGE';
  const valider = (e: FormEvent) => {
    e.preventDefault();
    if (n === null) { setErreur('Indiquez le nombre de poulets arrivés. Mettez 0 si rien n’est venu.'); return; }
    void envoyer(async () => {
      const r = await faire<Arrive>(direArrivee, () => appeler<Arrive>(`/espace/offres/${o.id}/arriver`, 'POST', { stock: n }));
      if (r.aDecider || !r.offre.arrives) setReste(true); else fermer();
    });
  };
  return (
    <Tiroir titre={enAvance ? 'Déjà arrivés ?' : 'Ils sont arrivés'} fermer={fermer}>
      {enAvance && <p className="avertit">Cet arrivage est prévu le {enDate(o.disponibleLe!)}. Comptez seulement si les poulets sont déjà là.</p>}
      <p className="note">{o.nomType}, {o.nomEleveur} : {poulets(o.stock)} {accord(o.stock, 'annoncé')}{o.gardes > 0 && `, ${o.gardes} ${accord(o.gardes, 'réservé')} pour ${commandes(o.reservations)}`}{o.demandes > 0 && `, ${o.demandes} demandés mais pas encore acceptés`}.</p>
      <Formulaire cle={`arrivee-${o.id}`} onSubmit={valider} onInput={() => setErreur('')}>
        <label>Combien sont arrivés ?<input id="nombre-arrives" name="arrives" inputMode="numeric" maxLength={6} autoComplete="off" value={nombre} onChange={(e) => setNombre(e.target.value)} /></label>
        {n !== null && o.gardes > 0 && <p className={n < o.gardes ? 'avertit' : 'note'} role="status">{n < o.gardes ? `Il en manque ${o.gardes - n} pour les réservations. Personne ne sera servi tout seul : vous choisirez pour chaque client.` : 'Les réservations payées seront confirmées tout de suite. Vous choisirez pour les autres.'}</p>}
        <p className="err" role="alert">{erreur}</p>
        <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : n === 0 ? 'Aucun poulet n’est arrivé' : 'Confirmer ce nombre'}</button>
        <button type="button" className="link" onClick={changerDate}>{enAvance ? 'Changer la date prévue' : 'Pas encore : changer la date'}</button>
      </Formulaire>
    </Tiroir>
  );
}

/** Les clients d'un arrivage : ceux qui attendent, puis, une fois les poulets comptés, une décision pour chacun. On peut s'arrêter et reprendre. */
export function Reservations({ offreId, prevenir: depart = false, fermer }: { offreId: number; prevenir?: boolean; fermer: () => void }) {
  const lecture = useLecture<ReservationsArrivage>(`/espace/offres/${offreId}/reservations`);
  const [prevenir, setPrevenir] = useState(depart);
  const l = lecture.valeur;
  if (!l) return <Tiroir garderBandeau titre="Réservations" fermer={fermer}><div className="attente"><Attente lecture={lecture} /></div></Tiroir>;
  const { offre: o, reservations, demandes } = l, tous = [...reservations, ...demandes];
  if (!o.disponibleLe) return <Tiroir garderBandeau titre="Tout est réglé" fermer={fermer}><p>Il n’y a plus de réservation à régler. {o.stock ? `${poulets(o.stock)} ${o.stock > 1 ? 'sont en vente' : 'est en vente'} sur le site.` : 'Il ne reste aucun poulet de cet arrivage.'}</p><button type="button" className="btn" onClick={fermer}>Fermer</button></Tiroir>;
  if (o.compteLe) return <Regler offre={o} reservations={reservations} fermer={fermer} suite={() => { if (tous.length) setPrevenir(true); else fermer(); }} />;
  if (prevenir) return (
    <Tiroir garderBandeau titre="Clients à prévenir" fermer={fermer}>
      <p className="note">Arrivage de {o.nomEleveur}, {o.nomType}. Le message annonce la date du {enDate(o.disponibleLe)}. C’est vous qui l’envoyez.</p>
      {tous.map((c) => <Prevenir key={c.id} commande={c} date={o.disponibleLe!} />)}
      {!tous.length && <p className="note">Personne n’a réservé sur cet arrivage.</p>}
      <button type="button" className="btn" onClick={fermer}>J’ai fini</button>
    </Tiroir>
  );
  return (
    <Tiroir garderBandeau titre="Réservations" fermer={fermer}>
      <p>{o.nomType}, {o.nomEleveur}<br />Arrivage du {enDate(o.disponibleLe)} : <b>{o.gardes} {accord(o.gardes, 'réservé')} sur {o.stock}</b></p>
      {reservations.length > 0 && <><h3>Acceptées, poulets gardés</h3><div className="dans-t">{reservations.map((c) => <LigneCommande key={c.id} commande={c} />)}</div></>}
      {demandes.length > 0 && <><h3>Pas encore acceptées</h3><div className="dans-t">{demandes.map((c) => <LigneCommande key={c.id} commande={c} />)}</div></>}
      {tous.length ? <div className="sec"><button type="button" onClick={() => setPrevenir(true)}>Prévenir les clients d’une nouvelle date</button></div> : <p className="note">Personne n’a réservé sur cet arrivage.</p>}
    </Tiroir>
  );
}

function Prevenir({ commande: c, date }: { commande: CommandeEspace; date: string }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <div className="part"><span><b>{c.nom}</b><small>{poulets(c.quantite)}, {c.reference}{ouvert && ', message ouvert'}</small></span>
      {c.telephone && (estFixe(c.telephone) ? <a className="link" href={`tel:${c.telephone}`}>Appeler</a>
        : <a className="link" href={lienWhatsApp(c.telephone, messageNouvelleDate(c.reference, c.quantite, date))} target="_blank" rel="noopener noreferrer" aria-label={`Écrire à ${c.nom} sur WhatsApp`} onClick={() => setOuvert(true)}>Écrire</a>)}</div>
  );
}

/** Les poulets sont comptés et il reste des choix à faire. Rien n'est en vente avant le dernier. */
function Regler({ offre: o, reservations, fermer, suite }: { offre: OffreEspace; reservations: CommandeEspace[]; fermer: () => void; suite: () => void }) {
  const { faire, dire, ouvrir } = useDonnees();
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(suite, `date-${o.id}`);
  const [occupe, setOccupe] = useState(false);
  const manque = o.gardes - o.stock;
  const servir = async (c: CommandeEspace) => {
    setOccupe(true);
    try { await faire(`${c.nom} : commande confirmée`, () => appeler<CommandeChangee>(`/espace/commandes/${c.id}/servir`, 'POST', { version: c.version })); } catch (e) { dire(phraseErreur(e)); } finally { setOccupe(false); }
  };
  const nouvelleDate = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const date = String(new FormData(e.currentTarget).get('date') ?? '');
    if (!date || date < demain()) { setErreur('Choisissez une date à partir de demain.'); return; }
    void envoyer(() => faire('Nouvelle date enregistrée', () => appeler<Fait>(`/espace/offres/${o.id}`, 'PATCH', { disponibleLe: date })));
  };
  const terminer = () => { faire('Arrivage terminé', () => appeler<Fait>(`/espace/offres/${o.id}/terminer`, 'POST')).then(fermer, (e: unknown) => dire(phraseErreur(e))); };
  return (
    <Tiroir garderBandeau titre={o.arrives ? 'Réservations à régler' : 'Aucun poulet arrivé'} fermer={fermer}>
      <p className="note">{o.nomType}, {o.nomEleveur} : {arrives(o.arrives!)} sur {o.prevus} {accord(o.prevus ?? 0, 'annoncé')}.</p>
      {o.gardes > 0 && <p className={manque > 0 ? 'avertit' : 'somme'} role="status">{o.stock === o.arrives ? arrives(o.arrives) : `Il reste ${poulets(o.stock)}`}, {o.gardes} {accord(o.gardes, 'réservé')}, {manque > 0 ? `il en manque ${manque}` : 'il y en a assez'}</p>}
      {!o.arrives && (
        <Formulaire cle={`date-${o.id}`} onSubmit={nouvelleDate} onInput={() => setErreur('')}>
          <label>Ils arriveront un autre jour ? Mettez la date<input name="date" type="date" min={demain()} /></label>
          <p className="err" role="alert">{erreur}</p>
          <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : 'Changer la date'}</button>
          {o.gardes > 0 && <p className="note">Les réservations restent. Vous verrez ensuite les clients à prévenir.</p>}
        </Formulaire>
      )}
      {reservations.length > 0 && <h3>{o.arrives ? 'Choisissez pour chaque client' : 'Ou réglez chaque réservation'}</h3>}
      {reservations.map((c) => (
        <div className="resa" key={c.id}>
          <p><b>{c.nom}</b> <Etiquette statut={c.statut} /></p>
          <p>{poulets(c.quantite)}, {c.recu ? `${francs(c.recu)} reçus` : c.avance ? 'avance pas reçue' : 'pas d’avance demandée'}{c.recu > 0 && c.avanceManquante > 0 && `, il manque ${francs(c.avanceManquante)}`}</p>
          <div className="sec">
            {c.statut === 'RESERVEE' && o.stock >= c.quantite && <button type="button" className="oui" disabled={occupe} onClick={() => void servir(c)}>Donner ses {poulets(c.quantite)}</button>}
            <button type="button" aria-label={`Autre choix pour ${c.nom}`} onClick={() => ouvrir(c.id)}>{c.statut === 'RESERVEE' ? 'Autre choix' : 'Avance, attendre ou annuler'}</button>
          </div>
        </div>
      ))}
      {reservations.length > 0 && <p className="note">Rien n’est remis en vente avant votre dernier choix. Vous pouvez fermer et reprendre plus tard.</p>}
      {!reservations.length && !o.arrives && <><p className="note">Aucune réservation à régler. S’il n’y aura pas de nouvelle date, terminez cet arrivage.</p><div className="sec"><button type="button" onClick={terminer}>Terminer cet arrivage</button></div></>}
    </Tiroir>
  );
}

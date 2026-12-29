import { useState } from 'react';
import { Link } from 'react-router';
import { tant } from '../../../partage/accords.ts';
import { aVerifier as estAVerifier, etatPoulets, jourDakar } from '../../../partage/metier.ts';
import type { Aujourdhui as LeJour, CommandeEspace, Eleveur, Fait, OffreEspace } from '../../../partage/modeles.ts';
import { OCCASIONS, TEXTES } from '../../../partage/textes.ts';
import { appeler } from './api.ts';
import { APrevenir, attendent } from './APrevenir.tsx';
import { Barres, Total } from './Barres.tsx';
import { LigneCommande } from './Commandes.tsx';
import { LigneDette } from './Dettes.tsx';
import { Attente, phraseErreur, useDonnees } from './Donnees.tsx';
import { accord, arrives, compte, ditGain, ditJour, francs, ilYA, maj, nb, nomDuJour } from './mots.ts';
import { RappelsFetes } from './Fete.tsx';
import { Chiffre } from './Gestes.tsx';
import { useLivrer } from './Livrer.tsx';
import { Vignette } from './Vignette.tsx';
import './tableau.css';

const Bloc = ({ titre, commandes }: { titre: string; commandes: CommandeEspace[] }) => commandes.length > 0 && (
  <><h2>{titre}</h2><div className="bloc">{commandes.map((c) => <LigneCommande key={c.id} commande={c} />)}</div></>
);

/** « 2 poulets fermiers, prêts à cuire » */
const ditQuoi = (c: CommandeEspace): string => `${c.nomType ? tant(c.quantite, c.nomType) : compte(c.quantite, 'poulet')}, ${c.poids ? `${c.poids}, ` : ''}${etatPoulets(c.quantite, c.pretACuire)}${!c.nomType && c.origine === 'SITE' ? ', type à conseiller' : ''}`;
const occasion = (c: CommandeEspace): string | undefined => TEXTES.occ[0][OCCASIONS.findIndex(([o]) => o === c.occasion)];
const VUES = 5;

function Demandes({ demandes }: { demandes: CommandeEspace[] }) {
  const { ouvrir } = useDonnees();
  const ligne = (c: CommandeEspace) => <div className="li" key={c.id}><button type="button" className="m" onClick={() => ouvrir(c.id)}><span className="nq"><b>{c.nom}</b>{c.occasion && <span className="qui">{occasion(c)}</span>}</span><small>{ditQuoi(c)}, {ilYA(c.creeLe)}</small></button>
    <button type="button" className="bt d" onClick={() => ouvrir(c.id)} aria-label={`Donner le prix à ${c.nom}`}>Donner le prix</button></div>;
  return <section className="bloc"><h2>Demandes à traiter</h2>{demandes.slice(0, VUES).map(ligne)}
    {demandes.length > VUES && <details><summary>{demandes.length - VUES > 1 ? `Voir les ${demandes.length - VUES} autres` : 'Voir la dernière'}</summary>{demandes.slice(VUES).map(ligne)}</details>}
    {!demandes.length && <p className="vide">Toutes les demandes ont une réponse.</p>}</section>;
}

function ALivrer({ commandes }: { commandes: CommandeEspace[] }) {
  const { ouvrir } = useDonnees(), { enCours, toucher, demande } = useLivrer();
  return <section className="bloc"><h2>À livrer aujourd’hui</h2>{commandes.map((c) => <div className="li" key={c.id}>
    <button type="button" className="m" onClick={() => ouvrir(c.id)}><b>{c.nom}</b><small>{ditQuoi(c)}<br />{c.lieu}{c.dateSouhaitee !== jourDakar() && <><br /><span className="av">{c.dateSouhaitee ? `Prévue ${ditJour(c.dateSouhaitee)}` : maj(ditJour(null))}</span></>}</small><strong>{c.reste ? `${francs(c.reste)} à recevoir` : 'Déjà payé'}</strong></button>
    <button type="button" className="bt d" disabled={enCours !== null} onClick={() => toucher(c)} aria-label={`C’est livré : ${c.nom}`}>C’est livré</button></div>)}
    {!commandes.length && <p className="vide">Aucune livraison prévue aujourd’hui.</p>}{demande}</section>;
}

/** Par type : ce qui est à vendre maintenant, et ce qui a déjà quitté le stock pour une commande confirmée. */
function VosPoulets({ offres, reserves }: { offres: readonly OffreEspace[]; reserves: LeJour['reserves'] }) {
  const la = offres.filter((o) => !o.disponibleLe && o.stock > 0), types = new Map<number, { nom: string; vendre: number; reserve: number }>();
  const ajouter = (id: number, nom: string, vendre: number, reserve: number) => { const t = types.get(id); types.set(id, { nom, vendre: vendre + (t?.vendre ?? 0), reserve: reserve + (t?.reserve ?? 0) }); };
  for (const o of offres) if (!o.disponibleLe) ajouter(o.typeId, o.nomType, o.stock, 0);
  for (const r of reserves) ajouter(r.typeId, r.nomType, 0, r.quantite);
  const l = [...types.values()].filter((t) => t.vendre + t.reserve > 0).sort((a, b) => b.vendre - a.vendre || b.reserve - a.reserve), plus = Math.max(1, ...l.map((t) => t.vendre + t.reserve)), eleveurs = new Set(la.map((o) => o.eleveurId)).size;
  const part = (n: number) => ({ width: `max(3px, ${(n / plus) * 100}%)` });
  return <section className="bloc"><h2>Vos poulets</h2>{!l.length ? <p className="vide">Aucun poulet à vendre pour le moment.</p> : <>
    <p>{nb(la.reduce((t, o) => t + o.stock, 0))} à vendre{eleveurs > 0 && `, chez ${compte(eleveurs, 'éleveur')}`}</p><div className="cle"><span><i className="s1" />À vendre</span><span><i className="s2" />Déjà réservés</span></div>
    <div className="stk">{l.map((t) => <div key={t.nom}><div className="l"><b>{t.nom}</b><span>{t.vendre < 10 && <><span className="av">{t.vendre ? 'Bientôt fini' : 'Fini'}</span>, </>}<b>{nb(t.vendre)}</b> à vendre</span></div>
      <div className="p">{t.vendre > 0 && <i className="s1" style={part(t.vendre)} />}{t.reserve > 0 && <i className="s2" style={part(t.reserve)} />}</div><small>{t.reserve ? `${nb(t.reserve)} ${accord(t.reserve, 'réservé')}` : 'Aucun réservé'}</small></div>)}</div></>}</section>;
}

function Arrivages({ offres }: { offres: readonly OffreEspace[] }) {
  const l = offres.filter((o) => o.disponibleLe && !o.compteLe && o.disponibleLe > jourDakar()).sort((a, b) => a.disponibleLe!.localeCompare(b.disponibleLe!));
  return <section className="bloc"><h2>Prochains arrivages</h2><div className="arr">{l.slice(0, VUES).map((o) => { const j = new Date(`${o.disponibleLe}T12:00:00Z`); return (
    <div key={o.id}><span className="dat"><b>{j.getUTCDate()}</b>{j.toLocaleDateString('fr-FR', { month: 'short', timeZone: 'UTC' })}</span><span><b>{tant(o.stock, o.nomType)}</b><small>{o.poids && `${o.poids}, `}{o.nomEleveur}, {o.zone}</small></span><small className="fin">{o.gardes ? `${nb(o.gardes)} ${accord(o.gardes, 'réservé')}` : 'Aucun réservé'}</small></div>); })}</div>
    {!l.length && <p className="vide">Aucun arrivage prévu.</p>}{l.length > VUES && <Link className="bt d" to="/espace/stocks">Voir les {l.length} arrivages</Link>}</section>;
}

/** Tant qu'il n'y a pas de stock : les trois pas pour vendre, à la place des lignes sur les stocks. */
function Debut({ eleveurs }: { eleveurs: readonly Eleveur[] }) {
  const vrais = eleveurs.filter((e) => !e.exemple), un = vrais.length === 1 ? vrais[0] : undefined;
  return (
    <section className="bloc debut"><h2>Mettez vos poulets sur le site</h2>
      <ol className="pas3">
        <li className={vrais.length ? 'fait' : undefined}><span className="no" aria-hidden="true">{vrais.length ? '✓' : 1}</span><span className="m"><b>Votre éleveur</b><small>{un ? `${un.nom}, ${un.zone}` : vrais.length ? `${vrais.length} éleveurs` : 'Son nom et sa zone suffisent.'}</small></span>
          {!vrais.length && <Link className="bt d prem" to="/espace/stocks" state={{ ajouter: true }}>Ajouter votre éleveur</Link>}</li>
        <li><span className="no" aria-hidden="true">2</span><span className="m"><b>Ses poulets</b><small>Combien, à quel prix, et quand ils sont prêts.</small></span>
          {vrais.length > 0 && <Link className="bt d prem" to="/espace/stocks" state={{ ajouter: true, eleveur: un?.id }}>Ajouter ses poulets</Link>}</li>
        <li><span className="no" aria-hidden="true">3</span><span className="m"><b>Voir le site</b><small>Comme un client.</small></span><a className="bt d" href="/" target="_blank" rel="noopener">Voir le site</a></li>
      </ol></section>
  );
}

/** D'abord ce qui demande un geste, dans l'ordre où il presse. Ensuite ce qui est calme, une ligne par partie. L'argent à la fin. */
export function Aujourdhui() {
  const { donnees, ouvrir, faire, fixer, dire } = useDonnees();
  const [retour, setRetour] = useState<OffreEspace | null>(null);
  const heure = new Date().getUTCHours(); // l'heure de Dakar
  const salut = <div className="tt"><div><h1>{heure < 18 ? 'Bonjour' : 'Bonsoir'} Babacar</h1><p>{maj(nomDuJour(jourDakar()))} {jourDakar().slice(0, 4)}</p></div><Link className="bt o" to="/espace/stocks" state={{ ajouter: true }}>Ajouter des poulets</Link></div>;
  if (!donnees) return <div className="tb">{salut}<Attente /></div>;
  const { demandes, aConfirmer, aLivrer, aRegler, enAttente, gagneCeMois, pouletsCeMois, semaine, gagneAvant, resteAEncaisser, dettes, reserves, fetes, feteActive } = donnees.aujourdhui;
  const premiere = demandes[0], clients = new Set(demandes.map((c) => c.clientId)).size, gagne = semaine.reduce((t, b) => t + b.gagne, 0), aFaire = demandes.length + aLivrer.length > 0;
  const aVerifier = donnees.offres.filter((o) => estAVerifier(o));
  const deRetour = donnees.offres.filter((o) => o.attentes > 0 && o.enVente);
  // Rien à vendre et rien d'annoncé : « Tous les stocks sont vérifiés » ne voudrait rien dire.
  const vide = !donnees.offres.some((o) => !o.exemple && (o.stock > 0 || o.disponibleLe));
  const comptes = donnees.offres.filter((o) => o.disponibleLe && o.compteLe);
  const calme = [!aFaire && 'Toutes les demandes ont une réponse.', !aFaire && 'Aucune livraison prévue aujourd’hui.', !aVerifier.length && !vide && 'Tous les stocks sont vérifiés.'].filter((x) => x !== false);
  const bon = (o: OffreEspace) => { faire('Stock vérifié', () => appeler<Fait>(`/espace/offres/${o.id}/verifier`, 'POST')).catch((e: unknown) => dire(phraseErreur(e))); };
  return (
    <div className="tb">
      {salut}
      {premiere && (
        <section className="une"><div><h2>{clients > 1 ? `${clients} clients attendent votre prix` : '1 client attend votre prix'}</h2><p>{demandes.length > 1 ? 'Le premier a écrit' : 'La demande est arrivée'} {ilYA(premiere.creeLe, true)}.</p></div>
          <button type="button" className="btn" onClick={() => ouvrir(premiere.id)}>{demandes.length > 1 ? 'Répondre au premier' : 'Donner le prix'}</button></section>
      )}
      {vide && <Debut eleveurs={donnees.eleveurs} />}
      <RappelsFetes rappels={fetes} active={feteActive} />
      {aFaire && <div className="g2"><Demandes demandes={demandes} /><ALivrer commandes={aLivrer} /></div>}
      {comptes.length > 0 && <><h2>Arrivages à régler</h2><div className="bloc">{comptes.map((o) => (
        <div className="rg" key={o.id}><Vignette offre={o} /><span className="m"><b>{o.nomType}</b><small>{o.nomEleveur}, {arrives(o.arrives!)} sur {o.prevus} {accord(o.prevus ?? 0, 'annoncé')}<br />{o.gardes ? `${o.gardes} ${accord(o.gardes, 'réservé')} à régler` : 'Nouvelle date ou fin à donner'}</small></span>
          <span className="act"><Link to="/espace/stocks" state={{ ouvrir: o.id }}>Régler</Link></span></div>
      ))}</div></>}
      <Bloc titre="À régler avec le client" commandes={aRegler} />
      <Bloc titre="Avance reçue, il manque des poulets" commandes={aConfirmer} />
      {deRetour.length > 0 && <><h2>Clients à prévenir</h2><div className="bloc">{deRetour.map((o) => (
        <div className="rg" key={o.id}><Vignette offre={o} /><span className="m"><b>{o.stock} × {o.nomType}</b><small>{o.nomEleveur}, de nouveau sur le site<br />{attendent(o.attentes)} ces poulets</small></span>
          <span className="act"><button type="button" className="ok" onClick={() => setRetour(o)}>Prévenir</button></span></div>
      ))}</div></>}
      {retour && <APrevenir offre={donnees.offres.find((o) => o.id === retour.id) ?? retour} fermer={() => setRetour(null)} />}
      {aVerifier.length > 0 && <><h2 id="a-verifier">{'Ces stocks sont-\u2060ils toujours bons\u00a0?'}</h2><p className="note haut">Touchez « Toujours bon », ou changez le chiffre.</p><div className="bloc">{aVerifier.map((o) => (
        <div className="rg" key={o.id}><Vignette offre={o} /><span className="m"><b>{o.stock} × {o.nomType}</b><small>{o.poids && <>{o.poids}<br /></>}{o.nomEleveur}, {o.zone}{o.disponibleLe && <><br />Ils devaient arriver : à confirmer</>}</small></span>
          <span className="act">{!o.disponibleLe && <button type="button" className="ok" onClick={() => bon(o)}>Toujours bon</button>}{o.disponibleLe ? <Link to="/espace/stocks">Changer</Link> : <Chiffre valeur={o.stock} min={0} nom={`Stock, ${o.nomType}, ${o.nomEleveur}`} enregistrer={(n) => fixer(o.id, n)} />}</span></div>
      ))}</div></>}
      <Bloc titre="Réservées, poulets pas encore arrivés" commandes={enAttente.filter((c) => !comptes.some((o) => o.id === c.reserveeSurId))} />
      {calme.length > 0 && <ul className="calme">{calme.map((x) => <li key={x}>{x}</li>)}</ul>}
      <div className="g2">
        <section className="bloc"><div className="tete"><div><h2>{gagne < 0 ? 'Perdu en 7 jours' : 'Gagné en 7 jours'}</h2><Total montant={gagne} /><p>Les 7 jours d’avant : {ditGain(gagneAvant, gagne < 0)}</p></div><Link className="bt d" to="/espace/benefices">Voir les bénéfices</Link></div>
          {semaine.some((b) => b.commandes > 0) ? <Barres barres={semaine} hauteur={190} axe={false} /> : <p className="vide">Aucune livraison ces 7 jours.</p>}
          <p className="pied">Depuis le début du mois : <b className={gagneCeMois < 0 ? 'neg' : undefined}>{ditGain(gagneCeMois, gagne < 0)}</b>, {compte(pouletsCeMois, 'poulet')} {accord(pouletsCeMois, 'livré')}.</p></section>
        <section className="bloc"><h2>On vous doit encore</h2>{dettes.length ? <><Total montant={resteAEncaisser} />{dettes.slice(0, 3).map((d) => <LigneDette key={d.id} dette={d} />)}{dettes.length > 3 && <Link className="lien" to="/espace/benefices">Voir les {dettes.length} commandes</Link>}</> : <p className="vide">Tout est payé.</p>}</section>
      </div>
      <div className="g2"><VosPoulets offres={donnees.offres} reserves={reserves} /><Arrivages offres={donnees.offres} /></div>
    </div>
  );
}

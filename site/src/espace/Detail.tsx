import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { calculer, estFixe, jourDakar, lienWhatsApp, manquePourPrix, messagePrix, resteAReserver } from '../../../partage/metier.ts';
import type { ChangementCommande, CommandeChangee, CommandeEspace, DetailCommande, Moyen, Somme } from '../../../partage/modeles.ts';
import { appeler } from './api.ts';
import { Formulaire, oublierBrouillon } from './Brouillon.tsx';
import { DemanderAvis } from './Avis.tsx';
import { Corriger, Etiquette } from './Commandes.tsx';
import { Attente, phraseErreur, useDonnees, useLecture } from './Donnees.tsx';
import { Nombre, Sur, useDeuxAppuis, Volontaire } from './Gestes.tsx';
import { nomOccasion } from '../../../partage/textes.ts';
import { accord, ditJour, enDate, francs, leJour, MOYENS, nomGenre, numero, ORIGINES, parMoyen, poulets, quoiTout, sansCoupure } from './mots.ts';
import { ditLivree, Transport, transportInconnu } from './Livrer.tsx';
import { Parts } from './Parts.tsx';
import { ARegler, Reservation, type Agir } from './Reservation.tsx';
import { Supprimer } from './Supprimer.tsx';
import { Tiroir } from './Tiroir.tsx';

const ATTENTE = 900;
/** Ce que Babacar a changé à l'écran. `null` : la case est vide, on n'envoie rien. */
type Saisie = Partial<{ prixVente: number | null; livraisonClient: number | null; livraisonOfferte: boolean; fraisTransport: number | null; parts: Record<number, number> }>;

/** Garde les changements à l'écran tout de suite, et les envoie ensemble un instant après. */
function useSaisie(id: number, lue: DetailCommande | null, relire: () => void) {
  const { faire, dire } = useDonnees();
  const [saisie, setSaisie] = useState<Saisie>({});
  const [recente, setRecente] = useState<CommandeEspace | null>(null);
  const aEnvoyer = useRef<Saisie>({});
  const enCours = useRef<Promise<unknown>>(Promise.resolve());
  const minuteur = useRef(0);
  const commande = recente && (!lue || recente.version > lue.commande.version) ? recente : lue?.commande ?? null;
  const derniere = useRef(commande);
  useEffect(() => { derniere.current = commande; }, [commande]);

  const recevoir = useCallback((r: CommandeChangee) => { derniere.current = r.commande; setRecente(r.commande); }, []);

  /** Envoie ce qui attend, puis rend la commande à jour. Une action part toujours après. */
  const vider = useCallback(async (): Promise<CommandeEspace> => {
    clearTimeout(minuteur.current);
    const s = aEnvoyer.current;
    aEnvoyer.current = {};
    const { parts, ...reste } = s;
    const corps: ChangementCommande = { ...Object.fromEntries(Object.entries(reste).filter(([, v]) => v !== null)), ...(parts && { parts: Object.entries(parts).map(([o, quantite]) => ({ offreId: Number(o), quantite })) }) };
    const avant = enCours.current;
    const envoi = (async () => {
      await avant.catch(() => {});
      if (!Object.keys(corps).length) return;
      try { recevoir(await faire('Commande mise à jour', () => appeler<CommandeChangee>(`/espace/commandes/${id}`, 'PATCH', corps))); } catch (e) { relire(); throw e; } finally {
        // Un champ retouché pendant l'envoi garde sa nouvelle valeur.
        setSaisie((x) => Object.fromEntries(Object.entries(x).filter(([k]) => !(k in s) || k in aEnvoyer.current)));
      }
    })();
    enCours.current = envoi;
    await envoi;
    return derniere.current!;
  }, [faire, id, recevoir, relire]);
  const envoyerSeul = useCallback(() => { vider().catch((e: unknown) => dire(phraseErreur(e))); }, [dire, vider]);

  const changer = useCallback((s: Saisie) => {
    aEnvoyer.current = { ...aEnvoyer.current, ...s };
    setSaisie((x) => ({ ...x, ...s }));
    clearTimeout(minuteur.current);
    minuteur.current = window.setTimeout(envoyerSeul, ATTENTE);
  }, [envoyerSeul]);

  // Le panneau se ferme ou le téléphone se verrouille : on n'attend pas la fin du délai.
  useEffect(() => {
    const partir = () => { if (Object.keys(aEnvoyer.current).length) envoyerSeul(); };
    const cache = () => { if (document.visibilityState === 'hidden') partir(); };
    document.addEventListener('visibilitychange', cache);
    return () => { document.removeEventListener('visibilitychange', cache); partir(); };
  }, [envoyerSeul]);

  return { commande, saisie, changer, vider, recevoir };
}

/** Une petite secousse quand une commande est confirmée ou une somme notée. Android seulement : ailleurs, et avec « réduire les animations », rien ne se passe. */
const vibrer = (): void => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(40); };

export function Detail({ id, fermer }: { id: number; fermer: () => void }) {
  const { faire, dire } = useDonnees();
  const lecture = useLecture<DetailCommande>(`/espace/commandes/${id}`);
  const { commande: c, saisie, changer, vider, recevoir } = useSaisie(id, lecture.valeur, lecture.relire);
  const [corriger, setCorriger] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const [ailleurs, setAilleurs] = useState(false), [livre, setLivre] = useState(false);
  if (!c || !lecture.valeur) return <Tiroir titre="Commande" fermer={fermer}><div className="attente"><Attente lecture={lecture} /></div></Tiroir>;
  const { offres, arrivage } = lecture.valeur;

  /** Une action sur la commande telle qu'elle est à l'écran, une fois tout enregistré. */
  const agir: Agir = async (chemin, phrase, corps = {}) => {
    setOccupe(true);
    try {
      const { version } = await vider();
      const avant = c.statut, r = await faire<CommandeChangee>((r) => r.probleme ? 'Somme notée, mais il manque des poulets' : typeof phrase === 'string' ? phrase : phrase(r.commande),
        () => appeler<CommandeChangee>(`/espace/commandes/${id}/${chemin}`, 'POST', { version, ...corps }));
      if (chemin === 'encaisser' || (r.commande.statut === 'CONFIRMEE' && avant !== 'CONFIRMEE')) vibrer();
      recevoir(r);
      return true;
    } catch (e) { lecture.relire(); dire(phraseErreur(e)); return false; } finally { setOccupe(false); }
  };

  /** « jour » part seulement si l'argent n'a pas été reçu aujourd'hui. */
  const encaisser = (phrase: string | ((x: CommandeEspace) => string)) => (montant: number, moyen: Moyen, jour: string) => agir('encaisser', phrase, { montant, moyen, ...(jour !== jourDakar() && { jour }) });

  const nouvelle = c.statut === 'NOUVELLE', attend = c.statut === 'AVANCE_ATTENDUE';
  const parts = saisie.parts ?? Object.fromEntries(c.parts.map((p) => [p.offreId, p.quantite]));
  const livraisonOfferte = saisie.livraisonOfferte ?? c.livraisonOfferte;
  const vue = { ...c, prixVente: saisie.prixVente === undefined ? c.prixVente : saisie.prixVente, livraisonOfferte, livraisonClient: saisie.livraisonClient === undefined ? c.livraisonClient : saisie.livraisonClient ?? 0, fraisTransport: saisie.fraisTransport === undefined ? c.fraisTransport : saisie.fraisTransport ?? 0 };
  const partsVues = saisie.parts
    ? offres.filter((o) => (parts[o.offreId] ?? 0) > 0).map((o) => ({ offreId: o.offreId, quantite: parts[o.offreId]!, prixEleveur: o.prixEleveur }))
    : c.parts;
  // Sans autre éleveur choisi, une demande sur un arrivage prendra tous ses poulets là-bas.
  const surArrivage = nouvelle && arrivage && !partsVues.length ? arrivage : null, resteArrivage = arrivage ? resteAReserver(arrivage.stock, arrivage.gardes) : 0;
  const reservable = surArrivage !== null && !surArrivage.compteLe && c.quantite <= resteArrivage;
  const compte = { ...vue, prixVente: vue.prixVente ?? 0, parts: surArrivage ? [{ offreId: surArrivage.id, quantite: c.quantite, prixEleveur: surArrivage.prixEleveur }] : partsVues }, k = calculer(compte);
  const manque = manquePourPrix(vue), complet = k.repartitionComplete;
  const trop = offres.find((o) => (parts[o.offreId] ?? 0) > o.stock);
  const autreType = c.typeId === null ? 0 : partsVues.reduce((t, p) => t + (offres.find((o) => o.offreId === p.offreId)?.typeId === c.typeId ? 0 : p.quantite), 0);
  const perte = vue.prixVente !== null && compte.parts.some((p) => p.prixEleveur >= vue.prixVente!);
  const message = manque ? null : messagePrix(c.reference, c.nomType && c.poids ? `${c.nomType} (${c.poids})` : c.nomType, c.pretACuire, c.lieu, compte);
  const choisirParts = ((nouvelle && (!surArrivage || ailleurs)) || attend) && !c.reserveeSurId;
  const versParts = choisirParts && <Parts offres={offres} parts={parts} quantite={c.quantite} typeId={c.typeId} changer={(p) => changer({ parts: p })} exemple={c.exemple}
    repartir={() => void agir('repartir', 'Répartition refaite')} occupe={occupe} trop={trop} autreType={autreType} nomType={c.nomType} poids={c.poids} />;

  if (corriger && nouvelle) return (
    <Tiroir titre="Modifier la commande" fermer={fermer}>
      <Corriger commande={c} retour={() => setCorriger(false)} envoyer={async (d) => { await vider(); recevoir(await faire('Commande modifiée', () => appeler<CommandeChangee>(`/espace/commandes/${id}`, 'PATCH', d))); }} />
    </Tiroir>
  );
  return (
    <Tiroir titre={c.nom} fermer={fermer}>
      <p className="tete-c"><Etiquette statut={c.statut} /> {c.reference}</p>
      <p><b>{quoiTout(c)}</b><br />{c.lieu}, {ditJour(c.dateSouhaitee)}<br />{c.telephone && <><a className="tel" href={`tel:${c.telephone}`}>{numero(c.telephone)}</a>, </>}{nomGenre(c.genre).toLowerCase()}{c.occasion && <><br />Occasion : {nomOccasion(c.occasion, 'fr')}</>}</p>
      {c.arrivageLe && attend && !c.reserveeSurId && <p className="avertit">Ses poulets ne sont plus gardés sur l’arrivage du {enDate(c.arrivageLe)}. Quand son avance sera là, choisissez les éleveurs.</p>}
      <p className="note">{ORIGINES[c.origine]} le {leJour(c.creeLe)}{c.nom !== c.nomClient && <><br />Numéro déjà connu sous le nom : {c.nomClient}</>}{c.exemple && <><br />Exemple : ce n’est pas une vraie commande.</>}</p>
      {nouvelle && <div className="sec"><button type="button" onClick={() => setCorriger(true)}>Modifier</button></div>}

      <ARegler commande={c} occupe={occupe} agir={agir} />

      {surArrivage && (
        <>
          <h3>Sur l’arrivage du {enDate(surArrivage.disponibleLe!)}</h3>
          <div className="part"><span><b>{surArrivage.nomEleveur}</b><small>{surArrivage.nomType}{surArrivage.poids && ` ${surArrivage.poids}`}, {surArrivage.zone}, à {francs(surArrivage.prixEleveur)}<br />{resteArrivage} à réserver sur {surArrivage.stock} {accord(surArrivage.stock, 'annoncé')}</small></span><b>{c.quantite}</b></div>
          {surArrivage.compteLe ? <p className="avertit">Ces poulets sont comptés. Réglez d’abord les réservations déjà acceptées, dans « Stocks », ou choisissez d’autres éleveurs.</p>
            : !reservable && <p className="avertit">Il ne reste pas assez de poulets à réserver. Changez le nombre avec « Modifier », ou choisissez d’autres éleveurs.</p>}
          {!ailleurs && <div className="sec"><button type="button" onClick={() => setAilleurs(true)}>Choisir d’autres éleveurs</button></div>}
        </>
      )}
      {nouvelle && arrivage && (ailleurs || !surArrivage) && <div className="sec"><button type="button" onClick={() => { setAilleurs(false); if (partsVues.length) changer({ parts: {} }); }}>Revenir à l’arrivage du {enDate(arrivage.disponibleLe!)}</button></div>}
      {versParts || (!surArrivage && <><h3>Éleveurs</h3>{c.parts.map((p) => <div className="part" key={p.offreId}><span><b>{p.nomEleveur}</b><small>{p.nomType}{p.poids && ` ${p.poids}`}, {p.zone}, à {francs(p.prixEleveur)}</small></span><b>{p.quantite}</b></div>)}{!c.parts.length && <p className="note">Aucun éleveur choisi.</p>}</>)}

      <h3>Prix</h3>
      <div className="calc">
        <div><span>Prix par poulet</span>{nouvelle ? (
          <span className="pm"><button type="button" aria-label="Moins 50 F" disabled={(vue.prixVente ?? 0) <= 50} onClick={() => changer({ prixVente: (vue.prixVente ?? 0) - 50 })}>−</button>
            <Nombre valeur={vue.prixVente || null} nom="Prix par poulet" changer={(n) => changer({ prixVente: n || null })} />
            <button type="button" aria-label="Plus 50 F" onClick={() => changer({ prixVente: (vue.prixVente ?? 0) + 50 })}>+</button></span>
        ) : <b>{c.prixVente ? francs(c.prixVente) : 'Pas donné'}</b>}</div>
        <div><span>Livraison payée par le client</span>{c.region === 'DAKAR' ? <b>Gratuite</b> : nouvelle ? (
          <span className="offrir"><button type="button" aria-pressed={livraisonOfferte} onClick={() => changer({ livraisonOfferte: !livraisonOfferte, livraisonClient: 0 })}>Offerte</button>
            <Nombre valeur={vue.livraisonClient || null} nom="Livraison payée par le client" changer={(n) => changer({ livraisonClient: n ?? 0, livraisonOfferte: false })} /></span>
        ) : <b>{c.livraisonOfferte ? 'Offerte' : c.livraisonClient ? francs(c.livraisonClient) : 'Pas décidée'}</b>}</div>
        <div><span>Votre transport</span>{nouvelle ? <Nombre valeur={vue.fraisTransport} nom="Votre transport" changer={(n) => changer({ fraisTransport: n })} /> : <b>{francs(c.fraisTransport)}</b>}</div>
        <div><span>Total pour le client</span><b>{vue.prixVente ? francs(k.total) : '—'}</b></div>
        {k.avance > 0 && vue.prixVente && c.statut !== 'ANNULEE' && <div><span>Avance, la moitié</span><b>{francs(k.avance)}</b></div>}
        {c.statut !== 'ANNULEE' && <div><span>Votre bénéfice{!complet && <small>quand tous les poulets sont répartis</small>}</span><b className={k.marge <= 0 && complet ? 'marge perte' : 'marge'}>{vue.prixVente && complet ? francs(k.marge) : '—'}</b></div>}
      </div>
      {perte && (nouvelle || attend) && <p className="avertit" role="status">Attention : votre prix n’est pas plus haut que celui de l’éleveur. Vous ne gagnez rien sur ces poulets.</p>}
      {!perte && complet && vue.prixVente !== null && k.marge <= 0 && nouvelle && <p className="avertit" role="status">Attention : avec le transport, cette commande ne vous rapporte rien.</p>}

      {nouvelle && (
        <>
          <h3>Message pour le client</h3>
          {message ? <p className="bulle">{sansCoupure(message)}</p> : <p className="somme non">{manque}</p>}
          {message && <Envoyer commande={c} message={message} avant={() => { vider().catch((e: unknown) => dire(phraseErreur(e))); }} />}
          {/* Accepter engage le stock et l'argent : un premier appui montre ce qui va se passer, le deuxième le fait. */}
          <Volontaire texte="Le client accepte" libre={!manque && (surArrivage ? reservable : complet && !trop) && !occupe} question={k.avance ? `Le client accepte ${francs(k.total)} et doit verser ${francs(k.avance)} d’avance ?` : `Le client accepte ${francs(k.total)} ?`}
            note={surArrivage ? `${poulets(c.quantite)} ${c.quantite > 1 ? 'seront gardés' : 'sera gardé'} pour ce client sur l’arrivage.` : k.avance ? 'Le stock sera retiré quand l’avance sera reçue.' : `${poulets(c.quantite)} ${c.quantite > 1 ? 'seront retirés' : 'sera retiré'} du stock.`} oui={k.avance ? `Oui, attendre ${francs(k.avance)}` : `Oui, ${surArrivage ? 'garder' : 'confirmer'} ${poulets(c.quantite)}`}
            faire={() => void agir('accepter', (x) => (x.statut === 'AVANCE_ATTENDUE' ? 'En attente de l’avance' : x.statut === 'RESERVEE' ? 'Réservée : ses poulets sont gardés' : 'Commande confirmée, stock mis à jour'))} />
        </>
      )}

      {attend && c.avanceManquante > 0 && <>
        {c.recu > 0 && <p className="somme">Déjà reçu : {francs(c.recu)}. Il manque {francs(c.avanceManquante)} pour l’avance.</p>}
        <Encaisser id={c.id} texte={`J’ai reçu l’avance : ${francs(c.avanceManquante)}`} propose={c.avanceManquante} max={c.reste} occupe={occupe} noter={encaisser((x) => (x.statut === 'CONFIRMEE' ? 'Avance reçue, stock mis à jour' : x.statut === 'RESERVEE' ? 'Avance reçue, ses poulets sont réservés' : 'Somme notée'))} />
      </>}
      {c.reserveeSurId !== null && arrivage && <Reservation commande={c} arrivage={arrivage} offres={offres} occupe={occupe} agir={agir} />}
      {attend && !c.avanceManquante && <>
        <p className="avertit">L’avance est reçue, mais la commande n’est pas confirmée : un éleveur n’a plus assez de poulets. Refaites la répartition ci-dessus, ou annulez.</p>
        <Volontaire texte="Confirmer la commande" libre={complet && !trop && !occupe} question={`Confirmer ${poulets(c.quantite)} ?`} note="Ils seront retirés du stock." oui={`Oui, confirmer ${poulets(c.quantite)}`} faire={() => void agir('confirmer', 'Commande confirmée, stock mis à jour')} />
      </>}
      {c.statut === 'CONFIRMEE' && (livre ? <Sur><Transport id={c.id} occupe={occupe} livrer={(fraisTransport) => agir('livrer', ditLivree, { fraisTransport })} /><button type="button" className="link" onClick={() => setLivre(false)}>Pas encore</button></Sur>
        : <button type="button" className="btn or" disabled={occupe} onClick={() => { if (transportInconnu(c)) setLivre(true); else void agir('livrer', ditLivree); }}>C’est livré</button>)}
      {(c.statut === 'CONFIRMEE' || c.statut === 'RESERVEE') && c.reste > 0 && <Encaisser id={c.id} discret texte="J’ai reçu une somme" propose={c.reste} max={c.reste} occupe={occupe} noter={encaisser('Somme notée')} />}
      {c.statut === 'LIVREE' && <>
        {c.recu > 0 && <p className="somme">Déjà reçu : {francs(c.recu)}</p>}
        <Encaisser id={c.id} texte={`J’ai reçu le reste : ${francs(c.reste)}`} propose={c.reste} max={c.reste} occupe={occupe} noter={encaisser((x) => (x.statut === 'TERMINEE' ? 'Tout est payé' : 'Somme notée'))} />
      </>}

      {(c.statut === 'LIVREE' || c.statut === 'TERMINEE') && <DemanderAvis commandeId={c.id} />}

      {c.sommes.length > 0 && <Sommes commande={c} occupe={occupe} barrer={(somme, raison) => agir(`sommes/${somme}/barrer`, 'Somme barrée', { raison })} />}

      {(nouvelle || attend || c.statut === 'RESERVEE' || c.statut === 'CONFIRMEE') && (
        <div className="sec">
          {(attend || c.statut === 'RESERVEE') && !c.recu && !arrivage?.compteLe && <button type="button" disabled={occupe} onClick={() => void agir('rouvrir', 'Commande rouverte')}>Rouvrir pour corriger</button>}
          <button type="button" className="non" disabled={occupe} onClick={() => void agir('annuler', (x) => (x.aRegler ? `Commande annulée, ${francs(x.aRegler)} à régler avec le client` : 'Commande annulée')).then((ok) => { if (ok && !c.recu) fermer(); })}>Annuler la commande</button>
        </div>
      )}
      {/* Avec de l'argent noté, ou déjà livrée, elle reste dans les comptes : on l'annule, on ne la supprime pas. */}
      {!c.sommes.length && c.statut !== 'LIVREE' && c.statut !== 'TERMINEE' && <Supprimer quoi="commandes" id={c.id} ceci={nouvelle ? 'cette demande' : 'cette commande'} question={`Supprimer ${c.reference}, ${c.nom} ?`} fait="C’est supprimé" fin={fermer} />}
    </Tiroir>
  );
}

/** Ouvre la discussion du client avec le message déjà écrit. C'est Babacar qui l'envoie. */
function Envoyer({ commande: c, message, avant }: { commande: CommandeEspace; message: string; avant: () => void }) {
  return (
    <>
      {c.telephone && estFixe(c.telephone) && <p className="avertit">C’est un numéro fixe : WhatsApp n’y est sûrement pas. Appelez plutôt le client.</p>}
      <a className="btn" href={lienWhatsApp(c.telephone ?? '', message)} target="_blank" rel="noopener noreferrer" onClick={avant}>Envoyer sur WhatsApp</a>
    </>
  );
}

function Encaisser({ id, texte, propose, max, occupe, discret = false, noter }: { id: number; texte: string; propose: number; max: number; occupe: boolean; discret?: boolean; noter: (montant: number, moyen: Moyen, jour: string) => Promise<boolean> }) {
  const { ouvert, setOuvert, pret } = useDeuxAppuis();
  const [montant, setMontant] = useState<number | null>(propose);
  const [moyen, setMoyen] = useState<Moyen | null>(null);
  // Ceux de Réglages.
  const acceptes = useDonnees().donnees?.reglages.moyensPaiement;
  const [jour, setJour] = useState(jourDakar);
  if (!ouvert) {
    const ouvrir = () => { setMontant(propose); setMoyen(null); setJour(jourDakar()); setOuvert(true); };
    return discret ? <div className="sec"><button type="button" onClick={ouvrir}>{texte}</button></div> : <button type="button" className="btn or" disabled={occupe} onClick={ouvrir}>{texte}</button>;
  }
  const cle = `argent-${id}`, trop = (montant ?? 0) > max, futur = jour > jourDakar();
  return (
    <Sur>
      <Formulaire cle={cle} onSubmit={(e) => e.preventDefault()}>
      <div className="calc"><div><span>Somme reçue, en F</span><Nombre cle="montant" valeur={montant} nom="Somme reçue" changer={setMontant} max={max} /></div></div>
      <fieldset className="choix"><legend>Comment ?</legend>{MOYENS.filter(([m]) => !acceptes || acceptes.includes(m)).map(([m, t]) => <label key={m}><input type="radio" name="moyen" value={m} checked={m === moyen} onChange={() => setMoyen(m)} /><span>{t}</span></label>)}</fieldset>
      <label className="quand">Reçue quel jour ?<input name="jour" type="date" max={jourDakar()} value={jour} onChange={(e) => setJour(e.target.value)} /></label>
      {futur && <p className="somme non">Cette date n’est pas encore arrivée.</p>}
      {trop && <p className="somme non">C’est trop : il reste {francs(max)} à payer.</p>}
      <button type="button" className="btn or" disabled={!pret || occupe || !montant || !moyen || !jour || trop || futur} onClick={() => { void noter(montant!, moyen!, jour).then((ok) => { if (ok) { oublierBrouillon(cle); setOuvert(false); } }); }}>
        {montant && moyen ? `Noter ${francs(montant)} reçus ${parMoyen(moyen)}` : montant ? 'Choisissez le moyen de paiement' : 'Écrivez la somme'}</button>
      </Formulaire>
      <button type="button" className="link" onClick={() => setOuvert(false)}>Pas encore</button>
    </Sur>
  );
}

function Sommes({ commande: c, occupe, barrer }: { commande: CommandeEspace; occupe: boolean; barrer: (somme: number, raison: string) => Promise<boolean> }) {
  const [choisie, setChoisie] = useState<number | null>(null);
  const [erreur, setErreur] = useState('');
  const valider = (e: FormEvent<HTMLFormElement>, s: Somme) => {
    e.preventDefault();
    const raison = String(new FormData(e.currentTarget).get('raison') ?? '').trim();
    if (!raison) { setErreur('Écrivez la raison en quelques mots.'); return; }
    void barrer(s.id, raison).then((ok) => { if (ok) { oublierBrouillon(`barrer-${s.id}`); setChoisie(null); } });
  };
  return (
    <>
      <h3>Argent reçu</h3>
      {c.sommes.map((s) => (
        <div key={s.id} className="somme-l">
          <div className="part"><span>{s.barreeLe ? <s><b>{francs(s.montant)}</b></s> : <b>{francs(s.montant)}</b>}<small>{s.nature === 'AVANCE' ? 'Avance' : 'Reste'} {parMoyen(s.moyen)}, le {leJour(s.recuLe)}{s.barreeLe && <><br />Barrée le {leJour(s.barreeLe)} : {s.raison}</>}</small></span>
            {!s.barreeLe && !(c.statut === 'ANNULEE' && c.reglements.length) && choisie !== s.id && <button type="button" className="link" aria-label={`Barrer ${francs(s.montant)}`} onClick={() => { setErreur(''); setChoisie(s.id); }}>Erreur ?</button>}</div>
          {choisie === s.id && !s.barreeLe && (
            <Formulaire cle={`barrer-${s.id}`} className="sur" onSubmit={(e) => valider(e, s)} onInput={() => setErreur('')}>
              <label>Pourquoi barrer {francs(s.montant)} ?<input name="raison" maxLength={120} placeholder="Chèque refusé" autoComplete="off" autoFocus /></label>
              <p className="note">La somme reste visible, barrée. Le stock ne bouge pas.</p>
              <p className="err" role="alert">{erreur}</p>
              <button className="btn" disabled={occupe}>Barrer cette somme</button>
              <button type="button" className="link" onClick={() => setChoisie(null)}>Garder cette somme</button>
            </Formulaire>
          )}
        </div>
      ))}
    </>
  );
}

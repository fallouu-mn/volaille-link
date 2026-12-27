import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { calculer, estFixe, lienWhatsApp, manquePourPrix, messagePrix, phraseRepartition } from '../../../partage/metier.ts';
import type { ChangementCommande, CommandeChangee, CommandeEspace, DetailCommande, Moyen, OffrePossible, Somme } from '../../../partage/modeles.ts';
import { appeler } from './api.ts';
import { Corriger, Etiquette } from './Commandes.tsx';
import { Attente, phraseErreur, useDonnees, useLecture } from './Donnees.tsx';
import { ditJour, enDate, entier, francs, leJour, MOYENS, nomGenre, numero, ORIGINES, parMoyen, poulets, quoi, sansCoupure } from './mots.ts';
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

export function Detail({ id, fermer }: { id: number; fermer: () => void }) {
  const { faire, dire } = useDonnees();
  const lecture = useLecture<DetailCommande>(`/espace/commandes/${id}`);
  const { commande: c, saisie, changer, vider, recevoir } = useSaisie(id, lecture.valeur, lecture.relire);
  const [corriger, setCorriger] = useState(false);
  const [occupe, setOccupe] = useState(false);
  if (!c || !lecture.valeur) return <Tiroir titre="Commande" fermer={fermer}><div className="attente"><Attente lecture={lecture} /></div></Tiroir>;
  const { offres } = lecture.valeur;

  /** Une action sur la commande telle qu'elle est à l'écran, une fois tout enregistré. */
  const agir = async (chemin: string, phrase: string | ((c: CommandeEspace) => string), corps: object = {}): Promise<boolean> => {
    setOccupe(true);
    try {
      const { version } = await vider();
      recevoir(await faire<CommandeChangee>((r) => r.probleme ? 'Somme notée, mais il manque des poulets' : typeof phrase === 'string' ? phrase : phrase(r.commande),
        () => appeler<CommandeChangee>(`/espace/commandes/${id}/${chemin}`, 'POST', { version, ...corps })));
      return true;
    } catch (e) { lecture.relire(); dire(phraseErreur(e)); return false; } finally { setOccupe(false); }
  };

  const nouvelle = c.statut === 'NOUVELLE', attend = c.statut === 'AVANCE_ATTENDUE';
  const parts = saisie.parts ?? Object.fromEntries(c.parts.map((p) => [p.offreId, p.quantite]));
  const livraisonOfferte = saisie.livraisonOfferte ?? c.livraisonOfferte;
  const vue = { ...c, prixVente: saisie.prixVente === undefined ? c.prixVente : saisie.prixVente, livraisonOfferte, livraisonClient: saisie.livraisonClient === undefined ? c.livraisonClient : saisie.livraisonClient ?? 0, fraisTransport: saisie.fraisTransport === undefined ? c.fraisTransport : saisie.fraisTransport ?? 0 };
  const partsVues = saisie.parts
    ? offres.filter((o) => (parts[o.offreId] ?? 0) > 0).map((o) => ({ offreId: o.offreId, quantite: parts[o.offreId]!, prixEleveur: o.prixEleveur }))
    : c.parts;
  const compte = { ...vue, prixVente: vue.prixVente ?? 0, parts: partsVues }, k = calculer(compte);
  const manque = manquePourPrix(vue), complet = k.repartitionComplete;
  const trop = offres.find((o) => (parts[o.offreId] ?? 0) > o.stock);
  const autreType = c.typeId === null ? 0 : partsVues.reduce((t, p) => t + (offres.find((o) => o.offreId === p.offreId)?.typeId === c.typeId ? 0 : p.quantite), 0);
  const perte = vue.prixVente !== null && partsVues.some((p) => p.prixEleveur >= vue.prixVente!);
  const message = manque ? null : messagePrix(c.reference, c.nomType ?? 'poulets', c.pretACuire, c.lieu, compte);
  const versParts = (nouvelle || attend) && <Parts offres={offres} parts={parts} quantite={c.quantite} typeId={c.typeId} changer={(p) => changer({ parts: p })} exemple={c.exemple}
    repartir={() => void agir('repartir', 'Répartition refaite')} occupe={occupe} trop={trop} autreType={autreType} nomType={c.nomType} />;

  if (corriger && nouvelle) return (
    <Tiroir titre="Modifier la commande" fermer={fermer}>
      <Corriger commande={c} retour={() => setCorriger(false)} envoyer={async (d) => { await vider(); recevoir(await faire('Commande modifiée', () => appeler<CommandeChangee>(`/espace/commandes/${id}`, 'PATCH', d))); }} />
    </Tiroir>
  );
  return (
    <Tiroir titre={c.nom} fermer={fermer}>
      <p className="tete-c"><Etiquette statut={c.statut} /> {c.reference}</p>
      <p>{quoi(c)}, <b>{c.pretACuire ? 'prêt à cuire' : 'vivant'}</b><br />{c.lieu}, {ditJour(c.dateSouhaitee)}<br />{c.telephone && <><a className="tel" href={`tel:${c.telephone}`}>{numero(c.telephone)}</a>, </>}{nomGenre(c.genre).toLowerCase()}</p>
      {c.arrivageLe && (nouvelle || attend) && <p className="avertit">Réservé sur l’arrivage du {enDate(c.arrivageLe)}. Rien n’est pris dans le stock d’aujourd’hui : attendez l’arrivée, ou choisissez d’autres éleveurs.</p>}
      <p className="note">{ORIGINES[c.origine]} le {leJour(c.creeLe)}{c.nom !== c.nomClient && <><br />Numéro déjà connu sous le nom : {c.nomClient}</>}{c.exemple && <><br />Exemple : ce n’est pas une vraie commande.</>}</p>
      {nouvelle && <div className="sec"><button type="button" onClick={() => setCorriger(true)}>Modifier</button></div>}

      {c.statut === 'ANNULEE' && c.recu > 0 && (
        <div className={c.aRendre ? 'rendre' : 'rendre fait'}>
          <p><b>{c.aRendre ? `Avance à rendre : ${francs(c.aRendre)}` : `Avance rendue : ${francs(c.recu)}`}</b><br />{c.aRendre ? 'Cette commande reste dans « Aujourd’hui » jusqu’à ce que l’argent soit rendu.' : `Le ${leJour(c.avanceRendueLe!)}`}</p>
          {c.aRendre > 0 && <button type="button" className="btn or" disabled={occupe} onClick={() => void agir('rendre', 'Avance rendue')}>C’est rendu</button>}
        </div>
      )}

      {versParts || <><h3>Éleveurs</h3>{c.parts.map((p) => <div className="part" key={p.offreId}><span><b>{p.nomEleveur}</b><small>{p.nomType}, {p.zone}, à {francs(p.prixEleveur)}</small></span><b>{p.quantite}</b></div>)}{!c.parts.length && <p className="note">Aucun éleveur choisi.</p>}</>}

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
          <Volontaire texte="Le client accepte" libre={!manque && complet && !trop && !occupe} question={k.avance ? `Le client accepte ${francs(k.total)} et doit verser ${francs(k.avance)} d’avance ?` : `Le client accepte ${francs(k.total)} ?`}
            note={k.avance ? 'Le stock sera retiré quand l’avance sera reçue.' : `${poulets(c.quantite)} ${c.quantite > 1 ? 'seront retirés' : 'sera retiré'} du stock.`} oui={k.avance ? `Oui, attendre ${francs(k.avance)}` : `Oui, confirmer ${poulets(c.quantite)}`}
            faire={() => void agir('accepter', (x) => (x.statut === 'AVANCE_ATTENDUE' ? 'En attente de l’avance' : 'Commande confirmée, stock mis à jour'))} />
        </>
      )}

      {attend && c.avanceManquante > 0 && <>
        {c.recu > 0 && <p className="somme">Déjà reçu : {francs(c.recu)}. Il manque {francs(c.avanceManquante)} pour l’avance.</p>}
        <Encaisser texte={`J’ai reçu l’avance : ${francs(c.avanceManquante)}`} propose={c.avanceManquante} max={c.reste} occupe={occupe} noter={(montant, moyen) => agir('encaisser', (x) => (x.statut === 'CONFIRMEE' ? 'Avance reçue, stock mis à jour' : 'Somme notée'), { montant, moyen })} />
      </>}
      {attend && !c.avanceManquante && <>
        <p className="avertit">L’avance est reçue, mais la commande n’est pas confirmée : un éleveur n’a plus assez de poulets. Refaites la répartition ci-dessus, ou annulez.</p>
        <Volontaire texte="Confirmer la commande" libre={complet && !trop && !occupe} question={`Confirmer ${poulets(c.quantite)} ?`} note="Ils seront retirés du stock." oui={`Oui, confirmer ${poulets(c.quantite)}`} faire={() => void agir('confirmer', 'Commande confirmée, stock mis à jour')} />
      </>}
      {c.statut === 'CONFIRMEE' && <button type="button" className="btn or" disabled={occupe} onClick={() => void agir('livrer', (x) => (x.statut === 'TERMINEE' ? 'Livrée et payée' : 'Livraison notée'))}>C’est livré</button>}
      {c.statut === 'CONFIRMEE' && c.reste > 0 && <Encaisser discret texte="J’ai reçu une somme" propose={c.reste} max={c.reste} occupe={occupe} noter={(montant, moyen) => agir('encaisser', 'Somme notée', { montant, moyen })} />}
      {c.statut === 'LIVREE' && <>
        {c.recu > 0 && <p className="somme">Déjà reçu : {francs(c.recu)}</p>}
        <Encaisser texte={`J’ai reçu le reste : ${francs(c.reste)}`} propose={c.reste} max={c.reste} occupe={occupe} noter={(montant, moyen) => agir('encaisser', (x) => (x.statut === 'TERMINEE' ? 'Tout est payé' : 'Somme notée'), { montant, moyen })} />
      </>}

      {c.sommes.length > 0 && <Sommes commande={c} occupe={occupe} barrer={(somme, raison) => agir(`sommes/${somme}/barrer`, 'Somme barrée', { raison })} />}

      {(nouvelle || attend || c.statut === 'CONFIRMEE') && (
        <div className="sec">
          {attend && !c.recu && <button type="button" disabled={occupe} onClick={() => void agir('rouvrir', 'Commande rouverte')}>Rouvrir pour corriger</button>}
          <button type="button" className="non" disabled={occupe} onClick={() => void agir('annuler', (x) => (x.aRendre ? `Commande annulée, ${francs(x.aRendre)} à rendre` : 'Commande annulée')).then((ok) => { if (ok && !c.recu) fermer(); })}>Annuler la commande</button>
        </div>
      )}
    </Tiroir>
  );
}

/** Un nombre entier à taper. Vide se dit `null`. */
function Nombre({ valeur, nom, changer, max }: { valeur: number | null; nom: string; changer: (n: number | null) => void; max?: number }) {
  return <input className={max !== undefined && (valeur ?? 0) > max ? 'nu trop' : 'nu'} type="text" inputMode="numeric" autoComplete="off" maxLength={8} aria-label={nom} value={valeur ?? ''} placeholder="0" onFocus={(e) => e.target.select()}
    onChange={(e) => { const t = e.target.value.replace(/\s/g, ''); if (!t) changer(null); else { const n = entier(t); if (n !== null) changer(n); } }} />;
}

function Parts({ offres, parts, quantite, typeId, nomType, changer, repartir, occupe, trop, autreType, exemple }: { offres: OffrePossible[]; parts: Record<number, number>; quantite: number; typeId: number | null; nomType: string | null; exemple: boolean;
  changer: (p: Record<number, number>) => void; repartir: () => void; occupe: boolean; trop: OffrePossible | undefined; autreType: number }) {
  const { donnees } = useDonnees();
  const reparties = Object.values(parts).reduce((t, n) => t + n, 0);
  const seulementExemples = !exemple && donnees?.offres.some((o) => o.exemple);
  return (
    <>
      <h3>Chez quels éleveurs ?</h3>
      {offres.map((o) => (
        <div className="part" key={o.offreId}>
          <span><b>{o.nomEleveur}</b><small>{o.nomType}, {o.stock} disponibles à {francs(o.prixEleveur)}</small></span>
          <Nombre valeur={parts[o.offreId] || null} max={o.stock} nom={`Quantité chez ${o.nomEleveur}, ${o.nomType}`} changer={(n) => { const p = { ...parts }; if (n) p[o.offreId] = n; else delete p[o.offreId]; changer(p); }} />
        </div>
      ))}
      {!offres.length && <p className="note">Aucun poulet disponible pour le moment.{seulementExemples && ' Les poulets d’exemple ne servent pas aux vraies commandes.'}</p>}
      <p className={reparties === quantite && !trop ? 'somme' : 'somme non'} role="status">{trop ? `${trop.nomEleveur} n’a que ${poulets(trop.stock)}` : phraseRepartition(quantite, reparties)}</p>
      {autreType > 0 && <p className="avertit">Attention : {poulets(autreType)} d’un autre type que « {nomType} ». Prévenez le client.</p>}
      {offres.length > 0 && <div className="sec"><button type="button" disabled={occupe || typeId === null} onClick={repartir}>Répartir pour moi</button></div>}
      {typeId === null && <p className="note">Le client n’a pas choisi de type. Choisissez-le avec « Modifier », ou remplissez les parts vous-même.</p>}
    </>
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

/** Deux appuis : le premier montre ce qui va se passer, le deuxième le fait. Le deuxième bouton attend un peu, pour qu'un double appui ne suffise pas. */
function useDeuxAppuis() {
  const [ouvert, setOuvert] = useState(false);
  const [pret, setPret] = useState(false);
  useEffect(() => {
    if (!ouvert) return;
    const m = setTimeout(() => setPret(true), 500);
    return () => { clearTimeout(m); setPret(false); };
  }, [ouvert]);
  return { ouvert, setOuvert, pret };
}
function Sur({ children }: { children: ReactNode }) {
  const bloc = useRef<HTMLDivElement>(null);
  const { taire } = useDonnees();
  useEffect(() => { taire(); bloc.current?.scrollIntoView({ block: 'nearest' }); }, [taire]);
  return <div className="sur" ref={bloc}>{children}</div>;
}
function Volontaire({ texte, question, note, oui, libre, faire }: { texte: string; question: string; note: string; oui: string; libre: boolean; faire: () => void }) {
  const { ouvert, setOuvert, pret } = useDeuxAppuis();
  if (!ouvert || !libre) return <button type="button" className="btn or" disabled={!libre} onClick={() => setOuvert(true)}>{texte}</button>;
  return (
    <Sur>
      <p><b>{question}</b><br />{note}</p>
      <button type="button" className="btn or" disabled={!pret} onClick={() => { setOuvert(false); faire(); }}>{oui}</button>
      <button type="button" className="link" onClick={() => setOuvert(false)}>Pas encore</button>
    </Sur>
  );
}

function Encaisser({ texte, propose, max, occupe, discret = false, noter }: { texte: string; propose: number; max: number; occupe: boolean; discret?: boolean; noter: (montant: number, moyen: Moyen) => Promise<boolean> }) {
  const { ouvert, setOuvert, pret } = useDeuxAppuis();
  const [montant, setMontant] = useState<number | null>(propose);
  const [moyen, setMoyen] = useState<Moyen | null>(null);
  if (!ouvert) {
    const ouvrir = () => { setMontant(propose); setMoyen(null); setOuvert(true); };
    return discret ? <div className="sec"><button type="button" onClick={ouvrir}>{texte}</button></div> : <button type="button" className="btn or" disabled={occupe} onClick={ouvrir}>{texte}</button>;
  }
  const trop = (montant ?? 0) > max;
  return (
    <Sur>
      <div className="calc"><div><span>Somme reçue, en F</span><Nombre valeur={montant} nom="Somme reçue" changer={setMontant} max={max} /></div></div>
      <fieldset className="choix"><legend>Comment ?</legend>{MOYENS.map(([m, t]) => <label key={m}><input type="radio" name="moyen" checked={m === moyen} onChange={() => setMoyen(m)} /><span>{t}</span></label>)}</fieldset>
      {trop && <p className="somme non">C’est trop : il reste {francs(max)} à payer.</p>}
      <button type="button" className="btn or" disabled={!pret || occupe || !montant || !moyen || trop} onClick={() => { void noter(montant!, moyen!).then((ok) => { if (ok) setOuvert(false); }); }}>
        {montant && moyen ? `Noter ${francs(montant)} reçus ${parMoyen(moyen)}` : montant ? 'Choisissez le moyen de paiement' : 'Écrivez la somme'}</button>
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
    void barrer(s.id, raison).then((ok) => { if (ok) setChoisie(null); });
  };
  return (
    <>
      <h3>Argent reçu</h3>
      {c.sommes.map((s) => (
        <div key={s.id} className="somme-l">
          <div className="part"><span>{s.barreeLe ? <s><b>{francs(s.montant)}</b></s> : <b>{francs(s.montant)}</b>}<small>{s.nature === 'AVANCE' ? 'Avance' : 'Reste'} {parMoyen(s.moyen)}, le {leJour(s.recuLe)}{s.barreeLe && <><br />Barrée le {leJour(s.barreeLe)} : {s.raison}</>}</small></span>
            {!s.barreeLe && !c.avanceRendueLe && choisie !== s.id && <button type="button" className="link" aria-label={`Barrer ${francs(s.montant)}`} onClick={() => { setErreur(''); setChoisie(s.id); }}>Erreur ?</button>}</div>
          {choisie === s.id && !s.barreeLe && (
            <form className="sur" noValidate onSubmit={(e) => valider(e, s)} onInput={() => setErreur('')}>
              <label>Pourquoi barrer {francs(s.montant)} ?<input name="raison" maxLength={120} placeholder="Chèque refusé" autoComplete="off" autoFocus /></label>
              <p className="note">La somme reste visible, barrée. Le stock ne bouge pas.</p>
              <p className="err" role="alert">{erreur}</p>
              <button className="btn" disabled={occupe}>Barrer cette somme</button>
              <button type="button" className="link" onClick={() => setChoisie(null)}>Garder cette somme</button>
            </form>
          )}
        </div>
      ))}
    </>
  );
}

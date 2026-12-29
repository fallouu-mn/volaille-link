import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { etatOffre } from '../../../partage/metier.ts';
import type { ChangementOffre, Fait, OffreEspace, Sexe } from '../../../partage/modeles.ts';
import { ditKg, enGrammes, lirePoids } from '../../../partage/poids.ts';
import { appeler } from './api.ts';
import { APrevenir, attendent } from './APrevenir.tsx';
import { Arrivee, Reservations } from './Arrivage.tsx';
import { Formulaire } from './Brouillon.tsx';
import { Attente, phraseErreur, useDonnees, useEnvoi } from './Donnees.tsx';
import { accord, arrives, demain, enDate, entier, francs, useAOuvrir } from './mots.ts';
import { Chiffre } from './Gestes.tsx';
import { AjouterPoulets, Ajoutes, ChampPoids, Illustration, POIDS_ENVERS, POIDS_FAUX, Precisions } from './Lots.tsx';
import { PartagerOffre } from './Partage.tsx';
import { ChampPhoto, envoyerPhoto } from './Photo.tsx';
import { DeuxiemeAppui, Supprimer } from './Supprimer.tsx';
import { Tiroir } from './Tiroir.tsx';
import { pourquoi, Vignette } from './Vignette.tsx';

type Panneau = 'modifier' | 'arrivee' | 'reservations' | 'prevenir' | 'attentes' | 'partager';
type Ouvert = { quoi: 'ajout'; eleveur?: number | undefined } | { quoi: 'ajoute'; ids: number[] } | { quoi: Panneau; offre: OffreEspace } | null;

export function Stocks() {
  const { donnees, commande } = useDonnees();
  const { state, pathname } = useLocation() as { state: { ajouter?: boolean; eleveur?: number } | null; pathname: string }, aller = useNavigate();
  const [choisi, setOuvert] = useState<Ouvert>(state?.ajouter ? { quoi: 'ajout', eleveur: state.eleveur } : null);
  // « Ajouter des poulets » depuis « Aujourd'hui » : une seule fois, pas à chaque retour en arrière.
  useEffect(() => { if (state?.ajouter) void aller(pathname, { replace: true, state: null }); }, [aller, pathname, state]);
  // Une commande ouverte depuis la liste des réservations prend la place du panneau. En la fermant, on y revient.
  const ouvert = commande === null ? choisi : null;
  const fermer = () => setOuvert(null);
  useAOuvrir(donnees?.offres, useCallback((offre: OffreEspace) => setOuvert({ quoi: 'reservations', offre }), []));
  const par = (arrivage: boolean, aConfirmer = false) => (donnees?.offres ?? []).filter((o) => {
    const { etat } = etatOffre(o.disponibleLe, o.stockVerifieLe);
    return arrivage ? !o.compteLe && etat === (aConfirmer ? 'ARRIVEE_A_CONFIRMER' : 'ARRIVAGE') : !o.disponibleLe;
  });
  const aRegler = (donnees?.offres ?? []).filter((o) => o.disponibleLe && o.compteLe);
  const lignes = (l: OffreEspace[]) => l.map((o) => <Ligne key={o.id} offre={o} ouvrir={(quoi) => setOuvert({ quoi, offre: o })} />);
  const aConfirmer = par(true, true);
  return (
    <>
      <div className="tt"><h1>Stocks</h1><button type="button" className="btn or" onClick={() => setOuvert({ quoi: 'ajout' })}>Ajouter des poulets</button></div>
      <p className="note haut">Touchez un chiffre pour le changer. Le site est mis à jour tout de suite.</p>
      {!donnees ? <Attente /> : (
        <>
          {aRegler.length > 0 && <><h2>Arrivés, il reste à choisir</h2><div className="bloc stocks">{lignes(aRegler)}</div><p className="note">Ils ne sont pas en vente tant que tout n’est pas réglé.</p></>}
          {aConfirmer.length > 0 && <><h2>{'À vérifier\u00a0: sont-\u2060ils arrivés\u00a0?'}</h2><div className="bloc stocks">{lignes(aConfirmer)}</div><p className="note">Ils ne sont plus sur le site tant que vous n’avez pas répondu.</p></>}
          {aRegler.length + aConfirmer.length > 0 && <h2>Disponibles</h2>}
          <div className="bloc stocks">{lignes(par(false))}{!par(false).length && <p className="vide-e">Aucun poulet disponible pour le moment.</p>}</div>
          <h2>Prochains arrivages</h2>
          <div className="bloc stocks">{lignes(par(true))}{!par(true).length && <p className="vide-e">Aucun arrivage prévu.</p>}</div>
        </>
      )}
      {ouvert?.quoi === 'ajout' && donnees && <AjouterPoulets eleveur={ouvert.eleveur} fermer={fermer} fini={(offres) => setOuvert({ quoi: 'ajoute', ids: offres.map((o) => o.id) })} />}
      {ouvert?.quoi === 'ajoute' && <Ajoutes ids={ouvert.ids} fermer={fermer} />}
      {ouvert?.quoi === 'modifier' && <Modifier offre={ouvert.offre} fermer={fermer} prevenir={() => setOuvert({ quoi: 'prevenir', offre: ouvert.offre })} />}
      {ouvert?.quoi === 'arrivee' && <Arrivee offre={ouvert.offre} fermer={fermer} regler={() => setOuvert({ quoi: 'reservations', offre: ouvert.offre })} changerDate={() => setOuvert({ quoi: 'modifier', offre: ouvert.offre })} />}
      {ouvert?.quoi === 'partager' && <PartagerOffre offre={ouvert.offre} fermer={fermer} />}
      {ouvert?.quoi === 'attentes' && <APrevenir offre={donnees?.offres.find((o) => o.id === ouvert.offre.id) ?? ouvert.offre} fermer={fermer} />}
      {(ouvert?.quoi === 'reservations' || ouvert?.quoi === 'prevenir') && <Reservations key={ouvert.quoi} offreId={ouvert.offre.id} prevenir={ouvert.quoi === 'prevenir'} fermer={fermer} />}
    </>
  );
}

const CACHE = { exemple: 'Exemple, jamais sur le site', eleveur: 'Caché du site : cet éleveur est caché', type: 'Caché du site : ce poulet est caché dans « Mes poulets »', offre: 'Caché du site' } as const;

function Ligne({ offre: o, ouvrir }: { offre: OffreEspace; ouvrir: (quoi: Panneau) => void }) {
  const { donnees, varier, fixer, faire, dire } = useDonnees(), cache = pourquoi(o, donnees?.types ?? []);
  const { etat, joursSansVerifier } = etatOffre(o.disponibleLe, o.stockVerifieLe);
  const nom = `${o.nomType}${o.poids ? ` ${o.poids}` : ''}, ${o.nomEleveur}`, gain = o.prixVente - o.prixEleveur, part = o.stock / o.stockReference;
  const changer = (c: ChangementOffre) => faire('Prix changé, les clients ne le voient pas', () => appeler<Fait>(`/espace/offres/${o.id}`, 'PATCH', c));
  const verifier = () => { faire('Stock vérifié', () => appeler<Fait>(`/espace/offres/${o.id}/verifier`, 'POST')).catch((e: unknown) => dire(phraseErreur(e))); };
  return (
    <div className="stock" data-offre={o.id}>
      <Vignette offre={o} />
      <div>
        <b>{o.nomType}</b>
        {o.poids && <small className="kg">{o.poids}</small>}
        <small>{o.nomEleveur}, {o.zone}{o.disponibleLe && <><br />{etat === 'ARRIVAGE' && !o.compteLe ? 'Arrivage du' : 'Prévus le'} {enDate(o.disponibleLe)}</>}</small>
        {o.disponibleLe && o.compteLe && <small className="alerte">{arrives(o.arrives!)} sur {o.prevus} {accord(o.prevus ?? 0, 'annoncé')}{o.gardes > 0 && `, ${o.gardes} ${accord(o.gardes, 'réservé')}`}{o.gardes > o.stock && ` : il en manque ${o.gardes - o.stock}`}</small>}
        {o.disponibleLe && !o.compteLe && <small className="demandes">{o.gardes} {accord(o.gardes, 'réservé')} sur {o.stock}</small>}
        {o.disponibleLe && !o.compteLe && o.demandes > 0 && <small className={o.gardes + o.demandes > o.stock ? 'alerte' : 'demandes'}>{o.demandes} {o.demandes > 1 ? 'demandés' : 'demandé'}, pas encore accepté{o.demandes > 1 && 's'}{o.gardes + o.demandes > o.stock && ` : il en manque ${o.gardes + o.demandes - o.stock}`}</small>}
        {o.attentes > 0 && !o.enVente && <small className="demandes">{attendent(o.attentes)} ces poulets</small>}
        {o.note && <small>Note : {o.note}</small>}
        {cache && <small className="alerte">{CACHE[cache]}</small>}
        {etat === 'A_VERIFIER' && joursSansVerifier >= 3 && <small className="alerte">Pas vérifié depuis {joursSansVerifier} jours</small>}
        <span className={part < 0.3 ? 'jauge bas-stock' : 'jauge'}><i style={{ transform: `scaleX(${part})` }} /></span>
      </div>
      <div className="pm">
        <button type="button" aria-label={`Enlever 1 : ${nom}`} disabled={!o.stock} onClick={() => varier(o.id, -1)}>−</button>
        <Chiffre valeur={o.stock} min={0} nom={`Stock : ${nom}`} enregistrer={(n) => fixer(o.id, n)} />
        <button type="button" aria-label={`Ajouter 1 : ${nom}`} onClick={() => varier(o.id, 1)}>+</button>
      </div>
      <div className="pp">
        <label>Éleveur<Chiffre valeur={o.prixEleveur} min={1} nom={`Prix de l’éleveur : ${nom}`} enregistrer={(prixEleveur) => changer({ prixEleveur })} /></label>
        <label>Vente<Chiffre valeur={o.prixVente} min={1} nom={`Prix de vente : ${nom}`} enregistrer={(prixVente) => changer({ prixVente })} /></label>
        <span className="g">+ {francs(gain)} par poulet</span>
      </div>
      <div className="act">
        {o.disponibleLe && o.compteLe && <button type="button" className="ok" onClick={() => ouvrir('reservations')}>{o.gardes ? 'Régler' : 'Date ou fin'}</button>}
        {o.attentes > 0 && o.enVente && <button type="button" className="ok" onClick={() => ouvrir('attentes')}>Prévenir {o.attentes} client{o.attentes > 1 && 's'}</button>}
        {o.disponibleLe && !o.compteLe && o.gardes + o.demandes > 0 && <button type="button" onClick={() => ouvrir('reservations')}>Réservations</button>}
        {etat === 'ARRIVEE_A_CONFIRMER' && !o.compteLe && <button type="button" className="ok" onClick={() => ouvrir('arrivee')}>Ils sont arrivés</button>}
        {etat === 'A_VERIFIER' && <button type="button" className="ok" onClick={verifier}>Toujours bon</button>}
        <button type="button" onClick={() => ouvrir('modifier')}>{etat === 'ARRIVEE_A_CONFIRMER' && !o.compteLe ? 'Changer la date' : 'Modifier'}</button>
        {o.enVente && o.stock > 0 && <button type="button" onClick={() => ouvrir('partager')}>Partager</button>}
        {etat === 'ARRIVAGE' && !o.compteLe && <button type="button" className="tot" onClick={() => ouvrir('arrivee')}>Déjà arrivés ?</button>}
      </div>
    </div>
  );
}

function Modifier({ offre: o, fermer, prevenir }: { offre: OffreEspace; fermer: () => void; prevenir: () => void }) {
  const { faire } = useDonnees();
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(() => {}, `poulet-${o.id}`);
  // Une fois les poulets comptés, la date se change dans « Régler ».
  const attendu = o.disponibleLe !== null && o.compteLe === null;
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [sansPhoto, setSansPhoto] = useState(false);
  // Un ancien poids écrit à la main se relit si c'est possible. Sinon il reste sur le site jusqu'à ce que Babacar mette les chiffres.
  const poids = lirePoids(o.poids), depart = { de: poids ? ditKg(poids[0]) : '', a: poids && poids[1] !== poids[0] ? ditKg(poids[1]) : '' }, age = String(o.ageSemaines ?? '');
  const valider = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), date = String(f.get('date') ?? '');
    const v = (n: string) => String(f.get(n) ?? '').trim(), sansPoids = f.has('sansPoids'), changePoids = sansPoids ? o.poids !== null : o.poids === null || v('poidsDe') !== depart.de || v('poidsA') !== depart.a, de = enGrammes(v('poidsDe')), a = v('poidsA') ? enGrammes(v('poidsA')) : de, semaines = v('age') ? entier(v('age')) : null;
    if (!sansPoids && changePoids && (!de || !a)) { setErreur(POIDS_FAUX); return; }
    if (!sansPoids && changePoids && de! > a!) { setErreur(POIDS_ENVERS); return; }
    if (v('age') && (!semaines || semaines > 200)) { setErreur('Écrivez l’âge en semaines, par exemple 7.'); return; }
    const nouvelleDate = attendu && date !== o.disponibleLe;
    if (nouvelleDate && date < demain()) { setErreur('Choisissez une date à partir de demain.'); return; }
    if (attendu && !nouvelleDate && etatOffre(o.disponibleLe, o.stockVerifieLe).etat === 'ARRIVEE_A_CONFIRMER') { setErreur('Mettez la nouvelle date d’arrivée.'); return; }
    void envoyer(async () => {
      let url = photoUrl;
      if (photo && !url) { url = await envoyerPhoto(photo); setPhotoUrl(url); }
      const c: ChangementOffre = { visible: f.has('visible'), ...(changePoids && (sansPoids ? { poidsMin: null, poidsMax: null } : { poidsMin: de!, poidsMax: a! })), ...(v('age') !== age && { ageSemaines: semaines }), sexe: (v('sexe') || null) as Sexe | null, note: v('note') || null, ...(nouvelleDate && { disponibleLe: date }), ...(url && { photoUrl: url }),
        ...((url || o.photoUrl) && { photoIllustration: f.has('illustration') }) };
      await faire('Offre modifiée', () => appeler<Fait>(`/espace/offres/${o.id}`, 'PATCH', c));
      if (nouvelleDate && o.gardes + o.demandes > 0) prevenir(); else fermer();
    });
  };
  return (
    <Tiroir titre={o.nomType} fermer={fermer}>
      <p className="note">{o.nomEleveur}, {o.zone}</p>
      <Formulaire cle={`poulet-${o.id}`} onSubmit={valider} onInput={() => setErreur('')}>
        <ChampPhoto actuelle={o.photoUrl} choisir={(b) => { setPhoto(b); setPhotoUrl(null); }} refuser={setErreur} />
        {(photo || o.photoUrl) && <Illustration defaultChecked={o.photoIllustration} />}
        {attendu && <label>Date d’arrivée<input name="date" type="date" min={demain()} defaultValue={o.disponibleLe!} /></label>}
        <ChampPoids de={{ name: 'poidsDe', defaultValue: depart.de }} a={{ name: 'poidsA', defaultValue: depart.a }} sans={{ defaultChecked: o.poids === null }} />
        {o.poids && !poids && <p className="note">Vous aviez écrit : « {o.poids} ». Le site le montre encore.</p>}
        <Precisions arrivage={attendu} lier={(nom) => ({ name: nom, defaultValue: { age, sexe: o.sexe ?? '', note: o.note ?? '' }[nom] })} />
        <label className="co"><input className="int" type="checkbox" name="visible" defaultChecked={o.visible} />Montrer sur le site</label>
        <p className="err" role="alert">{erreur}</p>
        <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : 'Enregistrer'}</button>
      </Formulaire>
      {o.photoUrl && !photo && (sansPhoto ? <DeuxiemeAppui question="Supprimer cette photo ?" phrase="Le site montrera un dessin à la place." retour={() => setSansPhoto(false)}
        faire={() => { void envoyer(async () => { await faire('Photo supprimée', () => appeler<Fait>(`/espace/offres/${o.id}`, 'PATCH', { photoUrl: null } satisfies ChangementOffre)); fermer(); }); }} />
        : <div className="sec"><button type="button" className="non" onClick={() => setSansPhoto(true)}>Supprimer la photo</button></div>)}
      <Supprimer quoi="offres" id={o.id} ceci={o.disponibleLe ? 'cet arrivage' : 'ces poulets'} question={o.disponibleLe ? `Supprimer cet arrivage de ${o.nomType} ?` : `Supprimer ces ${o.stock || ''} ${o.nomType} ?`.replace('  ', ' ')} fait="C’est supprimé" fin={fermer} />
    </Tiroir>
  );
}

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { etatOffre } from '../../../partage/metier.ts';
import type { ChangementOffre, Fait, NouvelleOffre, OffreEspace, SaisieEleveur, TypePoulet } from '../../../partage/modeles.ts';
import { fondPoulet, Poulet } from '../Poulet.tsx';
import { appeler } from './api.ts';
import { APrevenir, attendent } from './APrevenir.tsx';
import { Arrivee, Reservations } from './Arrivage.tsx';
import { Formulaire } from './Brouillon.tsx';
import { FicheEleveur } from './Eleveurs.tsx';
import { Attente, phraseErreur, useDonnees, useEnvoi } from './Donnees.tsx';
import { accord, arrives, demain, enDate, entier, francs, useAOuvrir } from './mots.ts';
import { Chiffre } from './Gestes.tsx';
import { ChampsPoulet, lirePoulet } from './MesPoulets.tsx';
import { PartagerOffre } from './Partage.tsx';
import { ChampPhoto, envoyerPhoto } from './Photo.tsx';
import { DeuxiemeAppui, Supprimer } from './Supprimer.tsx';
import { Tiroir } from './Tiroir.tsx';

const PRIX = 'Votre prix doit être plus haut que celui de l’éleveur.';

type Panneau = 'modifier' | 'arrivee' | 'reservations' | 'prevenir' | 'attentes' | 'partager' | 'ajoute';
type Ouvert = { quoi: 'ajout'; eleveur?: number | undefined } | { quoi: Panneau; offre: OffreEspace } | null;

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
      {ouvert?.quoi === 'ajout' && donnees && (donnees.eleveurs.some((e) => !e.exemple) ? <Ajout eleveur={ouvert.eleveur} fermer={fermer} fini={(offre) => setOuvert({ quoi: 'ajoute', offre })} />
        : <FicheEleveur key="debut" debut eleveur={null} fermer={fermer} suite={(eleveur) => setOuvert({ quoi: 'ajout', eleveur })} />)}
      {ouvert?.quoi === 'ajoute' && <Ajoute id={ouvert.offre.id} fermer={fermer} />}
      {ouvert?.quoi === 'modifier' && <Modifier offre={ouvert.offre} fermer={fermer} prevenir={() => setOuvert({ quoi: 'prevenir', offre: ouvert.offre })} />}
      {ouvert?.quoi === 'arrivee' && <Arrivee offre={ouvert.offre} fermer={fermer} regler={() => setOuvert({ quoi: 'reservations', offre: ouvert.offre })} changerDate={() => setOuvert({ quoi: 'modifier', offre: ouvert.offre })} />}
      {ouvert?.quoi === 'partager' && <PartagerOffre offre={ouvert.offre} fermer={fermer} />}
      {ouvert?.quoi === 'attentes' && <APrevenir offre={donnees?.offres.find((o) => o.id === ouvert.offre.id) ?? ouvert.offre} fermer={fermer} />}
      {(ouvert?.quoi === 'reservations' || ouvert?.quoi === 'prevenir') && <Reservations key={ouvert.quoi} offreId={ouvert.offre.id} prevenir={ouvert.quoi === 'prevenir'} fermer={fermer} />}
    </>
  );
}

/** Comme sur le site : la photo du lot, sinon celle du poulet, sinon le dessin. */
export function Vignette({ offre: o }: { offre: OffreEspace }) {
  const photo = o.photoUrl ?? useDonnees().donnees?.types.find((t) => t.id === o.typeId)?.photoUrl;
  return <span className="vig" style={{ background: fondPoulet(o.typeId, o.stock) }}>{photo ? <img src={photo} alt="" loading="lazy" /> : <Poulet typeId={o.typeId} />}</span>;
}
/** Pourquoi le client ne voit pas ces poulets, dans l'ordre où Babacar doit le corriger. null : il les voit. */
const pourquoi = (o: OffreEspace, types: readonly TypePoulet[]): 'exemple' | 'eleveur' | 'type' | 'offre' | null =>
  o.exemple ? 'exemple' : !o.eleveurActif ? 'eleveur' : types.find((t) => t.id === o.typeId)?.masque ? 'type' : !o.visible ? 'offre' : null;
const CACHE = { exemple: 'Exemple, jamais sur le site', eleveur: 'Caché du site : cet éleveur est caché', type: 'Caché du site : ce poulet est caché dans « Mes poulets »', offre: 'Caché du site' } as const;

function Ligne({ offre: o, ouvrir }: { offre: OffreEspace; ouvrir: (quoi: Panneau) => void }) {
  const { donnees, varier, fixer, faire, dire } = useDonnees(), cache = pourquoi(o, donnees?.types ?? []);
  const { etat, joursSansVerifier } = etatOffre(o.disponibleLe, o.stockVerifieLe);
  const nom = `${o.nomType}, ${o.nomEleveur}`, gain = o.prixVente - o.prixEleveur, part = o.stock / o.stockReference;
  const changer = (c: ChangementOffre) => faire('Prix changé, les clients ne le voient pas', () => appeler<Fait>(`/espace/offres/${o.id}`, 'PATCH', c));
  const verifier = () => { faire('Stock vérifié', () => appeler<Fait>(`/espace/offres/${o.id}/verifier`, 'POST')).catch((e: unknown) => dire(phraseErreur(e))); };
  return (
    <div className="stock" data-offre={o.id}>
      <Vignette offre={o} />
      <div>
        <b>{o.nomType}</b>
        <small>{o.nomEleveur}, {o.zone}{o.disponibleLe && <><br />{etat === 'ARRIVAGE' && !o.compteLe ? 'Arrivage du' : 'Prévus le'} {enDate(o.disponibleLe)}</>}</small>
        {o.disponibleLe && o.compteLe && <small className="alerte">{arrives(o.arrives!)} sur {o.prevus} {accord(o.prevus ?? 0, 'annoncé')}{o.gardes > 0 && `, ${o.gardes} ${accord(o.gardes, 'réservé')}`}{o.gardes > o.stock && ` : il en manque ${o.gardes - o.stock}`}</small>}
        {o.disponibleLe && !o.compteLe && <small className="demandes">{o.gardes} {accord(o.gardes, 'réservé')} sur {o.stock}</small>}
        {o.disponibleLe && !o.compteLe && o.demandes > 0 && <small className={o.gardes + o.demandes > o.stock ? 'alerte' : 'demandes'}>{o.demandes} {o.demandes > 1 ? 'demandés' : 'demandé'}, pas encore accepté{o.demandes > 1 && 's'}{o.gardes + o.demandes > o.stock && ` : il en manque ${o.gardes + o.demandes - o.stock}`}</small>}
        {o.attentes > 0 && !o.enVente && <small className="demandes">{attendent(o.attentes)} ces poulets</small>}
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

/** Après l'ajout : c'est sur le site, ou voici pourquoi ce n'y est pas et comment le corriger. */
function Ajoute({ id, fermer }: { id: number; fermer: () => void }) {
  const { donnees, faire, dire } = useDonnees();
  const o = donnees?.offres.find((x) => x.id === id);
  if (!donnees || !o) return <Tiroir garderBandeau titre="C’est annulé" fermer={fermer}><p className="note">Ces poulets ne sont plus dans votre stock.</p><button type="button" className="btn" onClick={fermer}>Fermer</button></Tiroir>;
  const quoi = pourquoi(o, donnees.types), eleveur = donnees.eleveurs.find((e) => e.id === o.eleveurId);
  const montrer = (phrase: string, chemin: string, methode: 'PUT' | 'PATCH', corps: object) => { faire(phrase, () => appeler<Fait>(chemin, methode, corps)).catch((e: unknown) => dire(phraseErreur(e))); };
  return (
    <Tiroir garderBandeau titre={quoi ? 'Pas encore sur le site' : 'C’est sur le site'} fermer={fermer}>
      <div className="part"><Vignette offre={o} /><span className="m"><b>{o.stock} × {o.nomType}</b><small>{o.zone}{o.disponibleLe && `, prêts le ${enDate(o.disponibleLe)}`}</small></span></div>
      {!quoi && <>
        <p className="note">Les clients les voient déjà. Une page ouverte sur leur téléphone se met à jour toute seule.</p>
        <a className="btn or" href={`/offre/${o.id}`} target="_blank" rel="noopener">Voir comme un client</a>
      </>}
      {quoi === 'eleveur' && eleveur && <>
        <p className="avertit">Les poulets de {o.nomEleveur} sont cachés : vous avez décoché « Montrer ses poulets sur le site ».</p>
        <button type="button" className="btn or" onClick={() => montrer(`Les poulets de ${eleveur.nom} sont sur le site`, `/espace/eleveurs/${eleveur.id}`, 'PUT', { nom: eleveur.nom, zone: eleveur.zone, telephone: eleveur.telephone, adresse: eleveur.adresse, notes: eleveur.notes, actif: true } satisfies SaisieEleveur)}>Montrer ses poulets</button>
      </>}
      {quoi === 'type' && <>
        <p className="avertit">{o.nomType} est caché dans « Mes poulets ».</p>
        <button type="button" className="btn or" onClick={() => montrer(`${o.nomType} est sur le site`, `/espace/types/${o.typeId}`, 'PATCH', { masque: false })}>Montrer ce poulet</button>
      </>}
      {quoi === 'offre' && <button type="button" className="btn or" onClick={() => montrer('Ces poulets sont sur le site', `/espace/offres/${o.id}`, 'PATCH', { visible: true })}>Montrer sur le site</button>}
      {quoi === 'exemple' && <p className="avertit">{o.nomEleveur} est un éleveur d’exemple : ses poulets ne vont jamais sur le site. Choisissez un vrai éleveur.</p>}
      <button type="button" className="link" onClick={fermer}>Fermer</button>
    </Tiroir>
  );
}

function Ajout({ eleveur, fermer, fini }: { eleveur: number | undefined; fermer: () => void; fini: (offre: OffreEspace) => void }) {
  const { donnees, faire } = useDonnees();
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(() => {}, 'poulets');
  const [type, setType] = useState('');
  const [prix, setPrix] = useState({ eleveur: '', vente: '' });
  const [prets, setPrets] = useState(true);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null); // déjà envoyée : un deuxième essai ne la renvoie pas
  if (!donnees) return null;
  const { eleveurs, types } = donnees, choix = type || String(types[0]?.id ?? '+');
  const pa = entier(prix.eleveur), pv = entier(prix.vente);

  const valider = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), v = (n: string) => String(f.get(n) ?? '').trim(), stock = entier(v('stock'));
    const probleme = !stock ? 'Indiquez le nombre de poulets.' : !pa || !pv ? 'Indiquez les deux prix.' : pv <= pa ? PRIX : choix === '+' && !v('typeNom') ? 'Donnez un nom à ce poulet.'
      : !prets && !v('date') ? 'Choisissez le jour où ils seront prêts.' : !prets && v('date') < demain() ? 'Choisissez une date à partir de demain.' : '';
    if (probleme || !stock || !pa || !pv) { setErreur(probleme); return; }
    void envoyer(async () => {
      let url = photoUrl;
      if (photo && !url) { url = await envoyerPhoto(photo); setPhotoUrl(url); }
      // La photo du lot sert aussi au nouveau poulet.
      const typeId = choix === '+' ? (await appeler<{ id: number }>('/espace/types', 'POST', { ...lirePoulet(f), photoUrl: url })).id : Number(choix);
      const offre: NouvelleOffre = { typeId, eleveurId: Number(v('eleveur')), stock, prixEleveur: pa, prixVente: pv, poids: v('poids') || null, disponibleLe: prets ? null : v('date'), photoUrl: url, photoIllustration: f.has('illustration') };
      fini((await faire(offre.disponibleLe ? 'Arrivage ajouté' : `${stock} ${accord(stock, 'poulet')} ${accord(stock, 'ajouté')}`, () => appeler<Fait & { offre: OffreEspace }>('/espace/offres', 'POST', offre))).offre);
    });
  };
  return (
    <Tiroir titre="Ajouter des poulets" fermer={fermer}>
      <Formulaire cle="poulets" onSubmit={valider} onInput={() => setErreur('')}>
        <ChampPhoto choisir={(b) => { setPhoto(b); setPhotoUrl(null); }} refuser={setErreur} />
        {photo && <Illustration />}
        <div className="deux">
          <label>Type<select name="type" value={choix} onChange={(e) => setType(e.target.value)}>{types.map((t) => <option key={t.id} value={t.id}>{t.nomFr}{t.masque && ' (caché)'}</option>)}<option value="+">+ Créer un nouveau poulet</option></select></label>
          <label>Éleveur<select name="eleveur" defaultValue={eleveur}>{eleveurs.map((x) => <option key={x.id} value={x.id}>{x.nom}, {x.zone}</option>)}</select></label>
        </div>
        {choix === '+' && <div className="nouveau"><ChampsPoulet /></div>}
        <div className="deux">
          <label>Combien de poulets<input name="stock" inputMode="numeric" maxLength={6} autoComplete="off" /></label>
          <label>Poids<input name="poids" maxLength={40} placeholder="1,5 à 1,8 kg" autoComplete="off" /></label>
        </div>
        <div className="deux">
          <label>Prix de l’éleveur<input name="prixEleveur" inputMode="numeric" maxLength={8} autoComplete="off" value={prix.eleveur} onChange={(e) => setPrix({ ...prix, eleveur: e.target.value })} /></label>
          <label>Votre prix<input name="prixVente" inputMode="numeric" maxLength={8} autoComplete="off" value={prix.vente} onChange={(e) => setPrix({ ...prix, vente: e.target.value })} /></label>
        </div>
        {pa !== null && pv !== null && <p className={pv > pa ? 'somme' : 'somme non'}>{pv > pa ? `Vous gagnez ${francs(pv - pa)} par poulet` : PRIX}</p>}
        <fieldset className="choix"><legend>{'Ces poulets sont\u00a0:'}</legend>
          <label><input type="radio" name="prets" value="oui" checked={prets} onChange={() => setPrets(true)} /><span>Déjà disponibles</span></label>
          <label><input type="radio" name="prets" value="non" checked={!prets} onChange={() => setPrets(false)} /><span>Pas encore prêts</span></label>
        </fieldset>
        {!prets && <div><label>{'Ils seront prêts le\u00a0:'}<input name="date" type="date" min={demain()} required /></label><p className="note">Les clients pourront les réserver.</p></div>}
        <p className="err" role="alert">{erreur}</p>
        <button className="btn or" disabled={envoi}>{envoi ? (photo && !photoUrl ? 'Envoi de la photo…' : 'Un instant…') : 'Mettre sur le site'}</button>
      </Formulaire>
    </Tiroir>
  );
}

const Illustration = ({ coche = false }: { coche?: boolean }) => <label className="co"><input className="int" type="checkbox" name="illustration" defaultChecked={coche} /><span>C’est une photo d’exemple, pas les vrais poulets<small>Le site écrira « Photo d’illustration ».</small></span></label>;

function Modifier({ offre: o, fermer, prevenir }: { offre: OffreEspace; fermer: () => void; prevenir: () => void }) {
  const { faire } = useDonnees();
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(() => {}, `poulet-${o.id}`);
  // Une fois les poulets comptés, la date se change dans « Régler ».
  const attendu = o.disponibleLe !== null && o.compteLe === null;
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [sansPhoto, setSansPhoto] = useState(false);
  const valider = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), date = String(f.get('date') ?? '');
    const nouvelleDate = attendu && date !== o.disponibleLe;
    if (nouvelleDate && date < demain()) { setErreur('Choisissez une date à partir de demain.'); return; }
    if (attendu && !nouvelleDate && etatOffre(o.disponibleLe, o.stockVerifieLe).etat === 'ARRIVEE_A_CONFIRMER') { setErreur('Mettez la nouvelle date d’arrivée.'); return; }
    void envoyer(async () => {
      let url = photoUrl;
      if (photo && !url) { url = await envoyerPhoto(photo); setPhotoUrl(url); }
      const c: ChangementOffre = { poids: String(f.get('poids') ?? '').trim() || null, visible: f.has('visible'), ...(nouvelleDate && { disponibleLe: date }), ...(url && { photoUrl: url }),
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
        {(photo || o.photoUrl) && <Illustration coche={o.photoIllustration} />}
        {attendu && <label>Date d’arrivée<input name="date" type="date" min={demain()} defaultValue={o.disponibleLe!} /></label>}
        <label>Poids<input name="poids" defaultValue={o.poids ?? ''} maxLength={40} placeholder="1,5 à 1,8 kg" autoComplete="off" /></label>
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

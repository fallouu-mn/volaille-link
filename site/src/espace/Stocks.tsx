import { useCallback, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { etatOffre } from '../../../partage/metier.ts';
import type { ChangementOffre, Fait, NouvelleOffre, OffreEspace } from '../../../partage/modeles.ts';
import { fondPoulet, Poulet } from '../Poulet.tsx';
import { appeler } from './api.ts';
import { APrevenir, attendent } from './APrevenir.tsx';
import { Arrivee, Reservations } from './Arrivage.tsx';
import { Attente, phraseErreur, useDonnees, useEnvoi } from './Donnees.tsx';
import { accord, arrives, demain, enDate, entier, francs, useAOuvrir } from './mots.ts';
import { Chiffre } from './Gestes.tsx';
import { PartagerOffre } from './Partage.tsx';
import { ChampPhoto, envoyerPhoto } from './Photo.tsx';
import { DeuxiemeAppui, Supprimer } from './Supprimer.tsx';
import { Tiroir } from './Tiroir.tsx';

const PRIX = 'Votre prix doit être plus haut que celui de l’éleveur.';

type Panneau = 'modifier' | 'arrivee' | 'reservations' | 'prevenir' | 'attentes' | 'partager';
type Ouvert = { quoi: 'ajout' } | { quoi: Panneau; offre: OffreEspace } | null;

export function Stocks() {
  const { donnees, commande } = useDonnees();
  const [choisi, setOuvert] = useState<Ouvert>(null);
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
      {ouvert?.quoi === 'ajout' && <Ajout fermer={fermer} />}
      {ouvert?.quoi === 'modifier' && <Modifier offre={ouvert.offre} fermer={fermer} prevenir={() => setOuvert({ quoi: 'prevenir', offre: ouvert.offre })} />}
      {ouvert?.quoi === 'arrivee' && <Arrivee offre={ouvert.offre} fermer={fermer} regler={() => setOuvert({ quoi: 'reservations', offre: ouvert.offre })} changerDate={() => setOuvert({ quoi: 'modifier', offre: ouvert.offre })} />}
      {ouvert?.quoi === 'partager' && <PartagerOffre offre={ouvert.offre} fermer={fermer} />}
      {ouvert?.quoi === 'attentes' && <APrevenir offre={donnees?.offres.find((o) => o.id === ouvert.offre.id) ?? ouvert.offre} fermer={fermer} />}
      {(ouvert?.quoi === 'reservations' || ouvert?.quoi === 'prevenir') && <Reservations key={ouvert.quoi} offreId={ouvert.offre.id} prevenir={ouvert.quoi === 'prevenir'} fermer={fermer} />}
    </>
  );
}

export const Vignette = ({ offre: o }: { offre: OffreEspace }) => (
  <span className="vig" style={{ background: fondPoulet(o.typeId, o.stock) }}>{o.photoUrl ? <img src={o.photoUrl} alt="" loading="lazy" /> : <Poulet typeId={o.typeId} />}</span>
);

function Ligne({ offre: o, ouvrir }: { offre: OffreEspace; ouvrir: (quoi: Panneau) => void }) {
  const { varier, fixer, faire, dire } = useDonnees();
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
        {o.exemple && <small className="alerte">Exemple, jamais sur le site</small>}
        {!o.exemple && (!o.visible || !o.eleveurActif) && <small className="alerte">Caché du site</small>}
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

function Ajout({ fermer }: { fermer: () => void }) {
  const { donnees, faire } = useDonnees();
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(fermer);
  const [type, setType] = useState('');
  const [prix, setPrix] = useState({ eleveur: '', vente: '' });
  const [prets, setPrets] = useState(true);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null); // déjà envoyée : un deuxième essai ne la renvoie pas
  if (!donnees) return null;
  const { eleveurs, types } = donnees;
  const pa = entier(prix.eleveur), pv = entier(prix.vente);

  const valider = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), v = (n: string) => String(f.get(n) ?? '').trim(), stock = entier(v('stock'));
    const probleme = !stock ? 'Indiquez le nombre de poulets.' : !pa || !pv ? 'Indiquez les deux prix.' : pv <= pa ? PRIX : type === '+' && !v('nomType') ? 'Donnez un nom au type.'
      : !prets && !v('date') ? 'Choisissez le jour où ils seront prêts.' : !prets && v('date') < demain() ? 'Choisissez une date à partir de demain.' : '';
    if (probleme || !stock || !pa || !pv) { setErreur(probleme); return; }
    void envoyer(async () => {
      let url = photoUrl;
      if (photo && !url) { url = await envoyerPhoto(photo); setPhotoUrl(url); }
      const typeId = type === '+' ? (await appeler<{ id: number }>('/espace/types', 'POST', { nomFr: v('nomType') })).id : Number(type || types[0]!.id);
      const offre: NouvelleOffre = { typeId, eleveurId: Number(v('eleveur')), stock, prixEleveur: pa, prixVente: pv, poids: v('poids') || null, disponibleLe: prets ? null : v('date'), photoUrl: url, photoIllustration: f.has('illustration') };
      await faire(offre.disponibleLe ? 'Arrivage ajouté sur le site' : `${stock} poulets ajoutés sur le site`, () => appeler<Fait>('/espace/offres', 'POST', offre));
    });
  };
  if (!eleveurs.length) return <Tiroir titre="Ajouter des poulets" fermer={fermer}><p className="note">Ajoutez d’abord un éleveur : ses poulets seront rangés sous son nom, pour vous seul.</p><Link className="btn or" to="/espace/eleveurs">Aller aux éleveurs</Link></Tiroir>;
  return (
    <Tiroir titre="Ajouter des poulets" fermer={fermer}>
      <form noValidate onSubmit={valider} onInput={() => setErreur('')}>
        <ChampPhoto choisir={(b) => { setPhoto(b); setPhotoUrl(null); }} refuser={setErreur} />
        {photo && <Illustration />}
        <div className="deux">
          <label>Type<select value={type || String(types[0]?.id)} onChange={(e) => setType(e.target.value)}>{types.map((t) => <option key={t.id} value={t.id}>{t.nomFr}</option>)}<option value="+">Autre type</option></select></label>
          <label>Éleveur<select name="eleveur">{eleveurs.map((x) => <option key={x.id} value={x.id}>{x.nom}, {x.zone}</option>)}</select></label>
        </div>
        {type === '+' && <label>Nom du type<input name="nomType" maxLength={60} autoComplete="off" autoFocus /></label>}
        <div className="deux">
          <label>Combien de poulets<input name="stock" inputMode="numeric" maxLength={6} autoComplete="off" /></label>
          <label>Poids<input name="poids" maxLength={40} placeholder="1,5 à 1,8 kg" autoComplete="off" /></label>
        </div>
        <div className="deux">
          <label>Prix de l’éleveur<input inputMode="numeric" maxLength={8} autoComplete="off" value={prix.eleveur} onChange={(e) => setPrix({ ...prix, eleveur: e.target.value })} /></label>
          <label>Votre prix<input inputMode="numeric" maxLength={8} autoComplete="off" value={prix.vente} onChange={(e) => setPrix({ ...prix, vente: e.target.value })} /></label>
        </div>
        {pa !== null && pv !== null && <p className={pv > pa ? 'somme' : 'somme non'}>{pv > pa ? `Vous gagnez ${francs(pv - pa)} par poulet` : PRIX}</p>}
        <fieldset className="choix"><legend>{'Ces poulets sont\u00a0:'}</legend>
          <label><input type="radio" name="prets" checked={prets} onChange={() => setPrets(true)} /><span>Déjà disponibles</span></label>
          <label><input type="radio" name="prets" checked={!prets} onChange={() => setPrets(false)} /><span>Pas encore prêts</span></label>
        </fieldset>
        {!prets && <div><label>{'Ils seront prêts le\u00a0:'}<input name="date" type="date" min={demain()} required /></label><p className="note">Les clients pourront les réserver.</p></div>}
        <p className="err" role="alert">{erreur}</p>
        <button className="btn or" disabled={envoi}>{envoi ? (photo && !photoUrl ? 'Envoi de la photo…' : 'Un instant…') : 'Mettre sur le site'}</button>
      </form>
    </Tiroir>
  );
}

const Illustration = ({ coche = false }: { coche?: boolean }) => <label className="co"><input className="int" type="checkbox" name="illustration" defaultChecked={coche} /><span>C’est une photo d’exemple, pas les vrais poulets<small>Le site écrira « Photo d’illustration ».</small></span></label>;

function Modifier({ offre: o, fermer, prevenir }: { offre: OffreEspace; fermer: () => void; prevenir: () => void }) {
  const { faire } = useDonnees();
  const { erreur, setErreur, envoi, envoyer } = useEnvoi(() => {});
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
      <form noValidate onSubmit={valider} onInput={() => setErreur('')}>
        <ChampPhoto actuelle={o.photoUrl} choisir={(b) => { setPhoto(b); setPhotoUrl(null); }} refuser={setErreur} />
        {(photo || o.photoUrl) && <Illustration coche={o.photoIllustration} />}
        {attendu && <label>Date d’arrivée<input name="date" type="date" min={demain()} defaultValue={o.disponibleLe!} /></label>}
        <label>Poids<input name="poids" defaultValue={o.poids ?? ''} maxLength={40} placeholder="1,5 à 1,8 kg" autoComplete="off" /></label>
        <label className="co"><input className="int" type="checkbox" name="visible" defaultChecked={o.visible} />Montrer sur le site</label>
        <p className="err" role="alert">{erreur}</p>
        <button className="btn or" disabled={envoi}>{envoi ? 'Un instant…' : 'Enregistrer'}</button>
      </form>
      {o.photoUrl && !photo && (sansPhoto ? <DeuxiemeAppui question="Supprimer cette photo ?" phrase="Le site montrera un dessin à la place." retour={() => setSansPhoto(false)}
        faire={() => { void envoyer(async () => { await faire('Photo supprimée', () => appeler<Fait>(`/espace/offres/${o.id}`, 'PATCH', { photoUrl: null } satisfies ChangementOffre)); fermer(); }); }} />
        : <div className="sec"><button type="button" className="non" onClick={() => setSansPhoto(true)}>Supprimer la photo</button></div>)}
      <Supprimer quoi="offres" id={o.id} ceci={o.disponibleLe ? 'cet arrivage' : 'ces poulets'} question={o.disponibleLe ? `Supprimer cet arrivage de ${o.nomType} ?` : `Supprimer ces ${o.stock || ''} ${o.nomType} ?`.replace('  ', ' ')} fait="C’est supprimé" fin={fermer} />
    </Tiroir>
  );
}

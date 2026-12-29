import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Aujourdhui, Eleveur, Fait, OffreEspace, ReglagesEspace, TypePoulet } from '../../../partage/modeles.ts';
import { appeler, ErreurApi } from './api.ts';
import { oublierBrouillon } from './Brouillon.tsx';

interface Donnees {
  offres: OffreEspace[]; eleveurs: Eleveur[]; types: TypePoulet[];
  /** Faux tant que Cloudinary n'est pas réglé sur le serveur. */
  photos: boolean;
  aujourdhui: Aujourdhui; reglages: ReglagesEspace;
}
interface Valeur {
  donnees: Donnees | null; panne: string; charger: () => Promise<void>;
  /** Envoie un changement, met la liste à jour et propose « Annuler ». Une erreur est rendue à l'appelant. */
  faire: <T extends Fait>(phrase: string | ((r: T) => string), demande: () => Promise<T>) => Promise<T>;
  /** + et − : l'écran change aussitôt, les appuis rapides partent ensemble. */
  varier: (offreId: number, pas: number) => void;
  /** Le chiffre tapé remplace les appuis pas encore envoyés. */
  fixer: (offreId: number, stock: number) => Promise<void>;
  dire: (phrase: string) => void;
  /** Un panneau s'ouvre : le bandeau ne doit pas cacher son bouton. */
  taire: () => void;
  /** Un panneau ouvert donne la place où montrer le bandeau. */
  placer: (place: HTMLElement | null) => void;
  /** Augmente à chaque rechargement : les écrans qui lisent autre chose relisent aussi. */
  tour: number;
  /** La commande ouverte dans le panneau, depuis n'importe quel écran. */
  commande: number | null; ouvrir: (commandeId: number | null) => void;
}
const Contexte = createContext<Valeur | null>(null);
export function useDonnees(): Valeur {
  const v = use(Contexte);
  if (!v) throw new Error('useDonnees doit être utilisé dans FournisseurDonnees');
  return v;
}

export const phraseErreur = (e: unknown): string => (e instanceof ErreurApi ? e.message : 'Un problème est survenu. Réessayez.');
const ATTENTE = 900;

/** Les données de l'espace et le bandeau « Annuler ». Au-dessus des écrans : changer d'écran ne perd aucun appui. */
export function FournisseurDonnees({ children }: { children: ReactNode }) {
  const [donnees, setDonnees] = useState<Donnees | null>(null);
  const [panne, setPanne] = useState('');
  const [enAttente, setEnAttente] = useState<Record<number, number>>({});
  const [bandeau, setBandeau] = useState<{ phrase: string; action: number | null } | null>(null);
  const [place, placer] = useState<HTMLElement | null>(null);
  const [tour, setTour] = useState(0);
  const [commande, ouvrir] = useState<number | null>(null);
  const lot = useRef(new Map<number, { total: number; minuteur: number }>());
  const file = useRef<Promise<unknown>>(Promise.resolve());
  const minuteur = useRef(0);

  // Les changements partent l'un après l'autre, dans l'ordre des gestes.
  const aTour = useCallback(<T,>(travail: () => Promise<T>): Promise<T> => {
    const r = file.current.then(travail, travail);
    file.current = r.catch(() => {});
    return r;
  }, []);

  const montrer = useCallback((phrase: string, action: number | null) => {
    setBandeau({ phrase, action });
    clearTimeout(minuteur.current);
    minuteur.current = window.setTimeout(() => setBandeau(null), action ? 7000 : 4500);
  }, []);
  const dire = useCallback((phrase: string) => montrer(phrase, null), [montrer]);

  const taire = useCallback(() => setBandeau(null), []);

  const charger = useCallback(async () => {
    try {
      const [offres, eleveurs, types, photos, aujourdhui, reglages] = await Promise.all([appeler<OffreEspace[]>('/espace/offres'), appeler<Eleveur[]>('/espace/eleveurs'),
        appeler<TypePoulet[]>('/espace/types'), appeler<{ disponibles: boolean }>('/espace/photos'), appeler<Aujourdhui>('/espace/aujourdhui'), appeler<ReglagesEspace>('/espace/reglages')]);
      setDonnees({ offres, eleveurs, types, photos: photos.disponibles, aujourdhui, reglages });
      setTour((t) => t + 1);
      setPanne('');
    } catch (e) { setPanne(phraseErreur(e)); }
  }, []);
  useEffect(() => { void charger(); }, [charger]);

  const faire = useCallback(<T extends Fait>(phrase: string | ((r: T) => string), demande: () => Promise<T>) => aTour(async () => {
    const r = await demande();
    await charger();
    montrer(typeof phrase === 'string' ? phrase : phrase(r), r.action);
    return r;
  }), [aTour, charger, montrer]);

  const oublier = useCallback((id: number, total: number) => setEnAttente((a) => ({ ...a, [id]: (a[id] ?? 0) - total })), []);

  const envoyer = useCallback((id: number) => {
    const l = lot.current.get(id);
    if (!l) return;
    lot.current.delete(id);
    clearTimeout(l.minuteur);
    if (!l.total) return;
    void aTour(async () => {
      try {
        const { action, offre } = await appeler<Fait & { offre: OffreEspace }>(`/espace/offres/${id}/stock`, 'POST', { variation: l.total });
        setDonnees((d) => d && { ...d, offres: d.offres.map((o) => (o.id === id ? offre : o)) });
        montrer('Stock mis à jour sur le site', action);
      } catch (e) {
        // Sans réponse, on ne sait pas si c'est passé : on relit le vrai chiffre au lieu de renvoyer.
        await charger();
        dire(phraseErreur(e));
      }
      oublier(id, l.total);
    });
  }, [aTour, charger, dire, montrer, oublier]);

  const varier = useCallback((id: number, pas: number) => {
    const l = lot.current.get(id) ?? { total: 0, minuteur: 0 };
    clearTimeout(l.minuteur);
    lot.current.set(id, { total: l.total + pas, minuteur: window.setTimeout(() => envoyer(id), ATTENTE) });
    setEnAttente((a) => ({ ...a, [id]: (a[id] ?? 0) + pas }));
  }, [envoyer]);

  const fixer = useCallback(async (id: number, stock: number) => {
    const l = lot.current.get(id);
    if (l) { clearTimeout(l.minuteur); lot.current.delete(id); oublier(id, l.total); }
    await faire('Stock mis à jour sur le site', () => appeler<Fait>(`/espace/offres/${id}/stock`, 'POST', { stock }));
  }, [faire, oublier]);

  // Le téléphone se verrouille ou la page se ferme : on n'attend pas la fin du délai. Au retour, on montre les nouvelles demandes.
  useEffect(() => {
    const partir = () => {
      if (document.visibilityState === 'hidden') for (const id of [...lot.current.keys()]) envoyer(id);
      else void aTour(charger);
    };
    document.addEventListener('visibilitychange', partir);
    return () => document.removeEventListener('visibilitychange', partir);
  }, [aTour, charger, envoyer]);

  const annuler = (action: number) => {
    setBandeau(null);
    void aTour(async () => {
      try { await appeler(`/espace/actions/${action}/annuler`, 'POST'); await charger(); dire('C’est annulé'); } catch (e) { await charger(); dire(phraseErreur(e)); }
    });
  };

  const visibles = useMemo(() => donnees && { ...donnees, offres: donnees.offres.map((o) => {
    const stock = Math.max(0, o.stock + (enAttente[o.id] ?? 0));
    return stock === o.stock ? o : { ...o, stock, stockReference: Math.max(o.stockReference, stock) };
  }) }, [donnees, enAttente]);
  const valeur = useMemo<Valeur>(() => ({ donnees: visibles, panne, charger, faire, varier, fixer, dire, taire, placer, tour, commande, ouvrir }), [visibles, panne, charger, faire, varier, fixer, dire, taire, tour, commande]);

  const note = (
    <div className={bandeau ? 'toast la' : 'toast'} role="status">
      {bandeau && <><span>{bandeau.phrase}</span>{bandeau.action !== null && <button type="button" onClick={() => annuler(bandeau.action!)}>Annuler</button>}</>}
    </div>
  );
  return (
    <Contexte value={valeur}>
      {children}
      <div id="tiroirs" />
      {place ? createPortal(note, place) : note}
    </Contexte>
  );
}

/** Lit une adresse du serveur, et la relit après chaque changement. L'ancienne valeur reste à l'écran pendant ce temps. */
export function useLecture<T>(chemin: string | null): { valeur: T | null; panne: string; relire: () => void } {
  const { tour } = useDonnees();
  const [lu, setLu] = useState<{ chemin: string; valeur: T } | null>(null);
  const [panne, setPanne] = useState('');
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    if (chemin === null) return;
    let actuel = true;
    appeler<T>(chemin).then((valeur) => { if (actuel) { setLu({ chemin, valeur }); setPanne(''); } }).catch((e: unknown) => {
      if (!actuel) return;
      setPanne(phraseErreur(e));
      // Elle n'existe plus : ne pas laisser l'ancienne à l'écran.
      if (e instanceof ErreurApi && e.code === 404) setLu(null);
    });
    return () => { actuel = false; };
  }, [chemin, tour, essai]);
  return { valeur: lu && lu.chemin === chemin ? lu.valeur : null, panne, relire: useCallback(() => setEssai((n) => n + 1), []) };
}

/** Envoie le formulaire, garde l'erreur à l'écran et ferme si tout va bien. `cle` : son brouillon, effacé une fois enregistré. */
export function useEnvoi(fermer: () => void, cle?: string) {
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const envoyer = async (travail: () => Promise<unknown>) => {
    setErreur('');
    setEnvoi(true);
    try { await travail(); if (cle) oublierBrouillon(cle); fermer(); } catch (e) { setErreur(phraseErreur(e)); setEnvoi(false); }
  };
  return { erreur, setErreur, envoi, envoyer };
}

/** Pendant le chargement : la forme des cartes. En panne : la phrase et « Réessayer ». Sans `lecture`, celle des données communes. */
export function Attente({ lecture }: { lecture?: { panne: string; relire: () => void } }) {
  const commun = useDonnees();
  const panne = lecture ? lecture.panne : commun.panne, charger = lecture ? lecture.relire : commun.charger;
  if (panne) return <div className="bloc vide-e"><p role="alert">{panne}</p><button type="button" className="link" onClick={() => void charger()}>Réessayer</button></div>;
  return <div className="bloc" aria-busy="true" aria-label="Chargement">{[0, 1, 2].map((i) => <div key={i} className="rg ombre"><span className="vig" /><span className="m"><i /><i /></span></div>)}</div>;
}

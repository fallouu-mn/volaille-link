import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router';
import { jourDakar } from '../../../partage/metier.ts';
import { Aujourdhui } from './Aujourdhui.tsx';
import { Commandes } from './Commandes.tsx';
import { Detail } from './Detail.tsx';
import { FournisseurDonnees, useDonnees } from './Donnees.tsx';
import { Eleveurs } from './Eleveurs.tsx';
import { quandOuvrir, rappelerAbonnement } from './notifications.ts';
import { Avis } from './Avis.tsx';
import { MesPoulets } from './MesPoulets.tsx';
import { Reglages } from './Reglages.tsx';
import { Recherche } from './Recherche.tsx';
import { Stocks } from './Stocks.tsx';
import { Benefices } from './Benefices.tsx';
import { Clients } from './Suivi.tsx';

// Les icônes et l'ordre du menu viennent de la maquette (docs/maquette/espace.js).
const ICONES = {
  jour: 'M4 11L12 4l8 7v9H4z', commandes: 'M5 4h14v16l-3-2-2 2-2-2-2 2-2-2-3 2zM9 9h6M9 13h6', stocks: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
  benefices: 'M5 20V11M12 20V5M19 20v-6', plus: 'M5 12h.01M12 12h.01M19 12h.01', eleveurs: 'M4 20V10l8-6 8 6v10zM9 20v-6h6v6',
  clients: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-4 4-6 8-6s8 2 8 6z', avis: 'M4 5h16v11H10l-5 4v-4H4z', reglages: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6',
};
type Ecran = keyof typeof ICONES;
const ECRANS: [Ecran, string][] = [['jour', 'Aujourd’hui'], ['commandes', 'Commandes'], ['stocks', 'Stocks'], ['benefices', 'Bénéfices'],
  ['eleveurs', 'Éleveurs'], ['clients', 'Clients'], ['avis', 'Avis'], ['reglages', 'Réglages']];
const adresse = (e: Ecran): string => (e === 'jour' ? '/espace' : `/espace/${e}`);

const Icone = ({ nom }: { nom: Ecran }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={nom === 'plus' ? 4 : 2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONES[nom]} /></svg>
);
const Onglet = ({ ecran, titre }: { ecran: Ecran; titre: string }) => <NavLink to={adresse(ecran)} end={ecran === 'jour'}><Icone nom={ecran} />{titre}{ecran === 'commandes' && <Pastille />}</NavLink>;

/** Le nombre de demandes qui attendent un prix. */
function Pastille() {
  const n = useDonnees().donnees?.aujourdhui.demandes.length ?? 0;
  return n > 0 && <span className="pt" aria-label={`${n} sans réponse`}>{n}</span>;
}
function CommandeOuverte() {
  const { commande, ouvrir } = useDonnees();
  return commande !== null && <Detail key={commande} id={commande} fermer={() => ouvrir(null)} />;
}

/** Babacar retrouve son dernier écran dans la même journée. Un nouveau jour, à Dakar, commence sur « Aujourd'hui ». */
const DERNIER = 'vl-espace-ecran';
/** Écrit « 2026-12-29 /espace/stocks ». Rien d'écrit : première visite sur ce téléphone. */
const lireDernier = (): { jour: string; ecran: string } | null => { try { const [jour = '', ecran = ''] = (localStorage.getItem(DERNIER) ?? '').split(' '); return jour ? { jour, ecran } : null; } catch { return null; } };
const ACCUEIL = '/espace';
function useDernierEcran(): string | null {
  const { pathname, search } = useLocation();
  const net = pathname.replace(/\/+$/, '');
  const aller = useNavigate();
  const [retour] = useState(() => {
    const d = lireDernier();
    // Une notification mène toujours au bon endroit, même un nouveau jour.
    if (!d || search) return null;
    if (d.jour !== jourDakar()) return net === ACCUEIL ? null : ACCUEIL;
    return net === ACCUEIL && ECRANS.some(([e]) => e !== 'jour' && adresse(e) === d.ecran) ? d.ecran : null;
  });
  const [fait, setFait] = useState(retour === null);
  useEffect(() => {
    if (!fait) { if (net === retour) setFait(true); return; }
    try { localStorage.setItem(DERNIER, `${jourDakar()} ${net}`); } catch { /* navigation privée : on s'en passe */ }
  }, [fait, net, retour]);
  // L'espace resté ouvert depuis hier : il revient sur « Aujourd'hui », sauf si un panneau est ouvert, pour ne rien fermer pendant un travail.
  const revenir = useEffectEvent(() => { if (document.visibilityState === 'visible' && net !== ACCUEIL && lireDernier()?.jour !== jourDakar() && !document.querySelector('.tir, .apercu-fete')) void aller(ACCUEIL); });
  useEffect(() => { const voir = () => revenir(); document.addEventListener('visibilitychange', voir); return () => document.removeEventListener('visibilitychange', voir); }, []);
  return fait ? null : retour;
}

/**
 * Une notification touchée mène au bon endroit : « /espace/commandes?commande=12 » ouvre cette commande, « /espace?verifier=1 » montre les stocks à vérifier.
 * L'adresse est nettoyée ensuite : revenir en arrière ne rouvre rien.
 */
function DepuisNotification() {
  const { ouvrir, charger, donnees } = useDonnees();
  const { pathname, search } = useLocation();
  const aller = useNavigate();
  const cle = donnees?.reglages.cleNotifications;
  const suivre = useEffectEvent((ou: string) => { void charger(); void aller(ou); });
  useEffect(() => quandOuvrir((ou) => suivre(ou)), []);
  useEffect(() => { if (cle) rappelerAbonnement(cle).catch(() => { /* sans réseau : ce sera pour la prochaine ouverture */ }); }, [cle]);
  const pret = donnees !== null;
  useEffect(() => {
    if (!search || !pret) return;
    const q = new URLSearchParams(search), commande = Number(q.get('commande'));
    if (Number.isInteger(commande) && commande > 0) ouvrir(commande);
    if (q.has('verifier')) document.getElementById('a-verifier')?.scrollIntoView({ block: 'start' });
    void aller(pathname, { replace: true, state: null });
  }, [aller, ouvrir, pathname, pret, search]);
  return null;
}

/** Écran pas encore construit : il sera remplacé à l'étape 6. */
const Vide = ({ titre }: { titre: string }) => <><div className="tt"><h1>{titre}</h1></div><div className="bloc"><p className="vide-e">Cet écran n’est pas encore prêt.</p></div></>;

const PRETS: Partial<Record<Ecran, ReactNode>> = { jour: <Aujourdhui />, commandes: <Commandes />, stocks: <Stocks />, benefices: <Benefices />, eleveurs: <Eleveurs />, clients: <Clients />, avis: <Avis />, reglages: <Reglages /> };

export function Cadre({ sortir, erreur }: { sortir: () => void; erreur: string }) {
  const retour = useDernierEcran();
  return (
    <FournisseurDonnees>
    {retour && <Navigate to={retour} replace />}
    <div className="cadre">
      <nav className="cote" aria-label="Espace">
        <span className="logo">Volaille Link</span>
        {ECRANS.map(([e, t]) => <Onglet key={e} ecran={e} titre={t} />)}
        <div className="bas"><Link to="/">Voir le site</Link><button type="button" onClick={sortir}>Se déconnecter</button></div>
      </nav>
      <main className="zone">
        <Recherche />
        <p className="err" role="alert">{erreur}</p>
        <Routes>
          {ECRANS.map(([e, t]) => <Route key={e} path={e === 'jour' ? '/' : e} element={PRETS[e] ?? <Vide titre={t} />} />)}
          <Route path="mes-poulets" element={<MesPoulets />} />
          <Route path="plus" element={
            <><div className="tt"><h1>Plus</h1></div><div className="bloc">
              {ECRANS.slice(4).map(([e, t]) => <Link key={e} className="rg" to={adresse(e)}><Icone nom={e} /><b className="m">{t}</b></Link>)}
              <Link className="rg" to="/"><b className="m">Voir le site</b></Link>
              <button type="button" className="rg" onClick={sortir}><b className="m">Se déconnecter</b></button>
            </div></>} />
          <Route path="*" element={<Navigate to="/espace" replace />} />
        </Routes>
      </main>
      <nav className="tabs" aria-label="Espace">
        <Onglet ecran="jour" titre="Jour" />
        {ECRANS.slice(1, 4).map(([e, t]) => <Onglet key={e} ecran={e} titre={t} />)}
        <Onglet ecran="plus" titre="Plus" />
      </nav>
    </div>
    <CommandeOuverte />
    <DepuisNotification />
    </FournisseurDonnees>
  );
}

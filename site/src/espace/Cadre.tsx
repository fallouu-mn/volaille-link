import type { ReactNode } from 'react';
import { Link, Navigate, NavLink, Route, Routes } from 'react-router';
import { FournisseurDonnees } from './Donnees.tsx';
import { Eleveurs } from './Eleveurs.tsx';
import { Stocks } from './Stocks.tsx';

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
const Onglet = ({ ecran, titre }: { ecran: Ecran; titre: string }) => <NavLink to={adresse(ecran)} end={ecran === 'jour'}><Icone nom={ecran} />{titre}</NavLink>;

/** Écran pas encore construit : il sera remplacé aux étapes 3 et 6. */
const Vide = ({ titre }: { titre: string }) => <><div className="tt"><h1>{titre}</h1></div><div className="bloc"><p className="vide-e">Cet écran n’est pas encore prêt.</p></div></>;

const PRETS: Partial<Record<Ecran, ReactNode>> = { stocks: <Stocks />, eleveurs: <Eleveurs /> };

export function Cadre({ sortir, erreur }: { sortir: () => void; erreur: string }) {
  return (
    <FournisseurDonnees>
    <div className="cadre">
      <nav className="cote" aria-label="Espace">
        <span className="logo">Volaille Link</span>
        {ECRANS.map(([e, t]) => <Onglet key={e} ecran={e} titre={t} />)}
        <div className="bas"><Link to="/">Voir le site des clients</Link><button type="button" onClick={sortir}>Se déconnecter</button></div>
      </nav>
      <main className="zone">
        <p className="err" role="alert">{erreur}</p>
        <Routes>
          {ECRANS.map(([e, t]) => <Route key={e} path={e === 'jour' ? '/' : e} element={PRETS[e] ?? <Vide titre={t} />} />)}
          <Route path="plus" element={
            <><div className="tt"><h1>Plus</h1></div><div className="bloc">
              {ECRANS.slice(4).map(([e, t]) => <Link key={e} className="rg" to={adresse(e)}><Icone nom={e} /><b className="m">{t}</b></Link>)}
              <Link className="rg" to="/"><b className="m">Voir le site des clients</b></Link>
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
    </FournisseurDonnees>
  );
}

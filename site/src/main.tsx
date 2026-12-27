import '@fontsource-variable/figtree';
import '@fontsource-variable/gabarito';
import './styles.css';
import { lazy, StrictMode, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import type { OffrePublique } from '../../partage/modeles.ts';
import { FournisseurLangue, useLangue } from './langue.tsx';

// L'espace de Babacar est chargé à part : les clients ne le téléchargent jamais.
const Espace = lazy(() => import('./espace/Espace.tsx'));

/** Écran de départ, à remplacer par la maquette (étape 4). Il prouve que le site, le serveur et la base se parlent. */
function Depart() {
  const { langue, changer, t } = useLangue();
  const [etat, setEtat] = useState('Connexion au serveur…');
  useEffect(() => {
    const arret = new AbortController();
    fetch('/api/public/offres', { signal: arret.signal })
      .then((r) => (r.ok ? (r.json() as Promise<OffrePublique[]>) : Promise.reject(new Error())))
      .then((o) => setEtat(`Serveur et base connectés, ${o.length} offre(s)`))
      .catch(() => { if (!arret.signal.aborted) setEtat('Le serveur ne répond pas. Lancez « npm run dev » dans une autre fenêtre.'); });
    return () => arret.abort();
  }, []);
  return (
    <main className="depart">
      <h1>{t('titre')}</h1>
      <p role="status">{etat}</p>
      <button type="button" onClick={() => changer(langue === 'fr' ? 'wo' : 'fr')}>{langue === 'fr' ? 'Wolof' : 'Français'}</button>
    </main>
  );
}

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/espace/*" element={<Suspense fallback={null}><Espace /></Suspense>} />
        <Route path="*" element={<FournisseurLangue><Depart /></FournisseurLangue>} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);

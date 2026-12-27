import '@fontsource-variable/figtree';
import '@fontsource-variable/gabarito';
import './styles.css';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { FournisseurLangue } from './langue.tsx';
import { Site } from './public/Site.tsx';

// L'espace de Babacar est chargé à part : les clients ne le téléchargent jamais.
const Espace = lazy(() => import('./espace/Espace.tsx'));

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/espace/*" element={<Suspense fallback={null}><Espace /></Suspense>} />
        <Route path="*" element={<FournisseurLangue><Site /></FournisseurLangue>} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);

import './polices.css';
import './styles.css';
import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { FournisseurLangue } from './langue.tsx';
import { Site } from './public/Site.tsx';

// L'espace de Babacar est chargé à part : les clients ne le téléchargent jamais.
const Espace = lazy(() => import('./espace/Espace.tsx'));

// Les polices sont déjà demandées par la page (index.html). On les active avant de dessiner : sinon le téléphone ouvre d'abord les siennes,
// ce qui prenait plus de temps que tout le reste, et le titre changeait de forme. Si elles tardent, on n'attend pas plus de 200 ms.
const polices = Promise.all(['800 1em "Gabarito Variable"', '500 1em "Figtree Variable"'].map((f) => document.fonts?.load(f, 'é'))).catch(() => {});
await Promise.race([polices, new Promise((suite) => setTimeout(suite, 200))]);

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

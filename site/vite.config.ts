import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { manques } from '../partage/legal.ts';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // Tant qu'une information légale manque, les conditions générales et les mentions légales ne sont pas dans le site construit pour la mise en ligne.
  // Elles se voient sur le PC : `npm run site`.
  define: { __LEGAL__: JSON.stringify(mode !== 'production' || manques().length === 0) },
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://127.0.0.1:8081' } },
  // Beaucoup de téléphones ne sont plus mis à jour : le site construit marche aussi sur eux.
  build: { outDir: 'dist', emptyOutDir: true, target: ['chrome100', 'firefox100', 'safari15.4'] },
}));

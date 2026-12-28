import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { manques } from '../partage/legal.ts';

/** Chaque fichier de code est aussi écrit compressé, trois fois plus léger. Le serveur envoie la version que le téléphone sait lire (`preCompressed` dans serveur/app.ts). */
const compresser: Plugin = {
  name: 'compresser', apply: 'build',
  writeBundle({ dir }) {
    for (const f of readdirSync(`${dir}/assets`)) if (/\.(m?js|css)$/.test(f)) {
      const contenu = readFileSync(`${dir}/assets/${f}`);
      writeFileSync(`${dir}/assets/${f}.br`, brotliCompressSync(contenu));
      writeFileSync(`${dir}/assets/${f}.gz`, gzipSync(contenu, { level: 9 }));
    }
  },
};

export default defineConfig(({ mode }) => ({
  plugins: [react(), compresser],
  // Tant qu'une information légale manque, les conditions générales et les mentions légales ne sont pas dans le site construit pour la mise en ligne.
  // Elles se voient sur le PC : `npm run site`.
  // `__ESSAI__` : « ?ciel=nuit » sur l'accueil, pour voir chaque moment du ciel. Absent du site construit pour la mise en ligne.
  define: { __LEGAL__: JSON.stringify(mode !== 'production' || manques().length === 0), __ESSAI__: JSON.stringify(mode !== 'production') },
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://127.0.0.1:8081' } },
  // Beaucoup de téléphones ne sont plus mis à jour : le site construit marche aussi sur eux.
  build: { outDir: 'dist', emptyOutDir: true, target: ['chrome100', 'firefox100', 'safari15.4'] },
}));

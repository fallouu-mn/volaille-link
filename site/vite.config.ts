import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://127.0.0.1:8081' } },
  // Beaucoup de téléphones ne sont plus mis à jour : le site construit marche aussi sur eux.
  build: { outDir: 'dist', emptyOutDir: true, target: ['chrome100', 'firefox100', 'safari15.4'] },
});

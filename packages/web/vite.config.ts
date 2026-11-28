import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Rutas relativas: la misma compilación sirve en / o detrás de un prefijo (/truco/).
  base: './',
  plugins: [react()],
  server: { host: true, port: 5173 },
});

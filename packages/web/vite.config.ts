import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative paths: the same build works at / or behind a path prefix (/truco/).
  base: './',
  plugins: [react()],
  server: { host: true, port: 5173 },
});

import { defineConfig } from 'vite';

// base: './' — относительные пути, чтобы сборка работала из локальных файлов (Capacitor).
export default defineConfig({
  base: './',
  build: {
    target: 'es2018',
    outDir: 'dist',
    chunkSizeWarningLimit: 900 // чанк Three.js (3D-просмотр) загружается лениво, только в Anatomy Lab,
  },
});

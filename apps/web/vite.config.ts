import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@tabler/icons-react': '@tabler/icons-react/dist/esm/icons/index.mjs',
    },
  },
  server: {
    // 5173: the API (apps/api) runs on 3001 (its .env PORT), DP-Admin uses 3000.
    port: 5173,
    open: true, // Automatically open the browser
    proxy: {
      // Proxy API calls to the nestjs-api backend.
      // '/api' is stripped, so /api/users hits Nest at GET /users.
      '/api': {
        // Override with API_PROXY_TARGET=http://localhost:3002 npm run dev
        // to point the app at another copy of the backend.
        target: process.env.API_PROXY_TARGET ?? 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  build: {
    outDir: 'dist', // Customize output directory
    sourcemap: false,
    // three.js alone is ~900 kB minified; it's lazy-loaded with the 3D
    // scenes, so it never blocks the first page load.
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        // Libraries change less often than our code; separate chunks stay
        // cached in the browser across deploys. The 3D packages get their
        // own chunk, loaded only with a 3D scene. (A package shared with the
        // rest of the app, like zustand, must not land in it, or the first
        // page load would pull all of three.js.)
        manualChunks(id) {
          // Vite's own chunk-loading helper is needed before anything else.
          if (id.includes('vite/preload-helper')) return 'react';
          if (!id.includes('node_modules')) return undefined;
          if (
            /[\\/]node_modules[\\/](three|three-stdlib|@react-three)[\\/]/.test(
              id,
            )
          ) {
            return 'three';
          }
          if (/[\\/]node_modules[\\/]@mantine[\\/]/.test(id)) return 'mantine';
          // One chunk for the icon set instead of a tiny file per icon.
          if (/[\\/]node_modules[\\/]@tabler[\\/]/.test(id)) return 'icons';
          if (
            /[\\/]node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(
              id,
            )
          ) {
            return 'react';
          }
          if (
            /[\\/]node_modules[\\/](@tanstack|axios|zod|react-hook-form|zustand)[\\/]/.test(
              id,
            )
          ) {
            return 'data';
          }
          return undefined;
        },
      },
    },
  },
});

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
    // 5173: nestjs-api runs on 3001 (its .env PORT), DP-Admin uses 3000.
    port: 5173,
    open: true, // Automatically open the browser
    proxy: {
      // Proxy API calls to the nestjs-api backend.
      // '/api' is stripped, so /api/users hits Nest at GET /users.
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  build: {
    outDir: 'dist', // Customize output directory
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'], // Split React into its own chunk
        },
      },
    },
  },
});

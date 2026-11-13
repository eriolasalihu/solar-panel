import App from '@/App';
import '@/assets/styles/resets.css';
import '@/assets/styles/globals.css';
import { registerTerreniServiceWorker } from '@/features/terreni/pwa/registerSw';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// The app shell and the reporter's reads stay available offline (sw.js).
registerTerreniServiceWorker();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

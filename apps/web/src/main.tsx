import App from '@/App';
import '@fontsource-variable/inter';
import '@/assets/styles/resets.css';
import '@/assets/styles/globals.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

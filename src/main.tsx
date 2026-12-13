import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { startUpdateChecks } from './updates.ts';
import './styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

if (import.meta.env.PROD) {
  window.addEventListener('load', () => {
    if (!('serviceWorker' in navigator)) {
      startUpdateChecks();
      return;
    }
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .then((registration) => startUpdateChecks(registration))
      .catch(() => startUpdateChecks());
  });
}

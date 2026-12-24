import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { i18nReady } from './i18n';
import './index.css';
import { registerServiceWorker } from './pwa/registerServiceWorker';

registerServiceWorker();

const root = createRoot(document.getElementById('root')!);
// If a language cannot be loaded, the game still starts in English
i18nReady.catch(() => {}).then(() => {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import '@fontsource-variable/sora';
import '@fontsource-variable/manrope';
import './index.css';
import App from './App';
import { normalizeRoutePath } from './config/seo';

const container = document.getElementById('root')!;
const initialPath = normalizeRoutePath(window.location.pathname);

const app = (
  <StrictMode>
    <App initialPath={initialPath} />
  </StrictMode>
);

if (container.hasChildNodes()) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}

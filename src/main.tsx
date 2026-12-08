import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { installFirestoreDiagnosticsGlobal } from './lib/firestore';
import './index.css';

installFirestoreDiagnosticsGlobal();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import * as Sentry from '@sentry/react';
import App from './App.tsx';
import { installFirestoreDiagnosticsGlobal } from './lib/firestore';
import { initSentry } from './lib/sentry';
import { initAnalytics } from './lib/analytics';
import './index.css';

// Initialize Sentry first (before React renders)
initSentry();

// Initialize Analytics
initAnalytics();

installFirestoreDiagnosticsGlobal();

// Wrap root with Sentry Error Boundary
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Sentry.ErrorBoundary
      fallback={({ error, resetError }) => (
        <div className="p-6 text-center font-sans">
          <h2 className="text-lg font-semibold mb-2">Algo salió mal</h2>
          <pre className="text-left bg-neutral-100 text-neutral-900 p-3 rounded overflow-auto text-sm">
            {error instanceof Error ? error.message : String(error || 'Error desconocido')}
          </pre>
          <button
            type="button"
            onClick={() => resetError()}
            className="mt-4 px-4 py-2 rounded bg-neutral-900 text-white cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}
    >
      <App />
    </Sentry.ErrorBoundary>
  </StrictMode>
);

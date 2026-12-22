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
      fallback={({ error, resetErrorBoundary }) => (
        <div style={{ padding: '20px', textAlign: 'center', fontFamily: 'system-ui' }}>
          <h2>Algo salió mal</h2>
          <pre style={{ textAlign: 'left', background: '#f5f5f5', padding: '10px', borderRadius: '4px', overflow: 'auto' }}>
            {error?.message || 'Error desconocido'}
          </pre>
          <button
            onClick={() => resetErrorBoundary()}
            style={{ marginTop: '16px', padding: '8px 16px', cursor: 'pointer' }}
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

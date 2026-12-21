import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import http from 'http';
import express from 'express';
import { createApiRouter } from './server/routes/index';
import { syncRateLimitsFromStore } from './server/security';
import { getStore } from './server/store';

// Load environment variables safely
try {
  const envFile = path.resolve(process.cwd(), '.env');
  if (fs.existsSync(envFile)) {
    dotenv.config({ path: envFile });
  } else {
    dotenv.config();
  }
} catch {
  // Ignore errors reading .env
}

function readCliArg(name: string): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === `--${name}` && args[i + 1]) {
      return args[i + 1];
    }
    if (arg.startsWith(`--${name}=`)) {
      return arg.slice(name.length + 3);
    }
  }
  return undefined;
}

function resolvePort(): number {
  const cliPort = Number(readCliArg('port'));
  if (!isNaN(cliPort) && cliPort > 0 && cliPort <= 65535) {
    return cliPort;
  }

  // En el contenedor de AI Studio, Cloud Run expone PORT=8080 para nginx y
  // DEFAULT_APP_PORT=3000 para la app. Si alguien ejecuta `npm run dev` sin
  // pasar --port, evitamos chocar con nginx en 8080.
  const envPort = process.env.PORT;
  const nginxPort = process.env.NGINX_PORT;
  if (envPort && nginxPort && envPort === nginxPort) {
    const defaultAppPort = Number(process.env.DEFAULT_APP_PORT);
    return !isNaN(defaultAppPort) && defaultAppPort > 0 && defaultAppPort <= 65535
      ? defaultAppPort
      : 3000;
  }

  const rawPort = Number(envPort);
  return !isNaN(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : 3000;
}

async function startServer() {
  // CONFIG & ENVIRONMENT VALIDATION
  const PORT = resolvePort();
  const HOST = readCliArg('host') || '0.0.0.0';
  if (!process.env.SESSION_SECRET && process.env.NODE_ENV === 'production') {
    console.warn('[CONFIG_WARN] SESSION_SECRET no está configurado en entorno de producción.');
  }

  // SECURITY FIX: restore persisted IP-level rate limits from store
  try {
    const store = await getStore();
    if (store.loginAttempts) syncRateLimitsFromStore(store.loginAttempts);
  } catch { /* ignore — fresh start */ }

  const app = express();
  const server = http.createServer(app);

  // Cloud Run / Kubernetes / Docker health check endpoint
  app.get('/healthz', (_req, res) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() });
  });

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime() });
  });

  app.use(express.json({ limit: '2mb' }));

  // Mount the unified API router
  app.use('/api', createApiRouter());

  // Error handler for API routes
  app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('API Error:', err);
    const status = err?.status || err?.statusCode || 500;

    // Sanitize error messages for 500-level errors to prevent information leakage
    const isServerError = status >= 500;
    const message = isServerError
      ? 'Error interno del servidor'
      : (err?.message || 'Error en la petición');

    const code = err?.code || (isServerError ? 'INTERNAL_ERROR' : 'BAD_REQUEST');
    res.status(status).json({ success: false, error: message, code });
  });

  const distPath = path.resolve(process.cwd(), 'dist');
  const isDev = process.env.NODE_ENV !== 'production';

  // Vite middleware for development; static assets for production
  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, HOST, () => {
    console.log(`TakeVault Server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});

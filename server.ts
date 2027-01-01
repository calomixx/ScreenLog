import './server/env';
import path from 'path';
import http from 'http';
import express from 'express';
import * as Sentry from '@sentry/node';
import { createApiRouter } from './server/routes/index';
import { syncRateLimitsFromStore } from './server/security';
import { getStore } from './server/store';
import { initSentry, isSentryInitialized } from './server/sentry';
import { logger, logRequest } from './server/logger';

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

  // Initialize Sentry (must be before other middleware)
  initSentry();

  // SECURITY FIX: restore persisted IP-level rate limits from store
  try {
    const store = await getStore();
    if (store.loginAttempts) syncRateLimitsFromStore(store.loginAttempts);
  } catch { /* ignore — fresh start */ }

  const app = express();
  const server = http.createServer(app);

  // Request logging middleware
  app.use(logRequest);

  // Cloud Run / Kubernetes / Docker health check endpoint
  app.get('/healthz', (_req, res) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() });
  });

  app.get('/api/health', (_req, res) => {
    res.status(200).json({ status: 'ok', uptime: process.uptime() });
  });

  // Prometheus-style metrics endpoint
  app.get('/metrics', async (_req, res) => {
    try {
      const store = await getStore();
      const memUsage = process.memoryUsage();
      const cpuUsage = process.cpuUsage();

      const metrics = [
        `# HELP screenlog_uptime_seconds Server uptime in seconds`,
        `# TYPE screenlog_uptime_seconds gauge`,
        `screenlog_uptime_seconds ${process.uptime()}`,
        ``,
        `# HELP screenlog_memory_bytes Memory usage in bytes`,
        `# TYPE screenlog_memory_bytes gauge`,
        `screenlog_memory_bytes{type="rss"} ${memUsage.rss}`,
        `screenlog_memory_bytes{type="heap_used"} ${memUsage.heapUsed}`,
        `screenlog_memory_bytes{type="heap_total"} ${memUsage.heapTotal}`,
        `screenlog_memory_bytes{type="external"} ${memUsage.external}`,
        ``,
        `# HELP screenlog_cpu_seconds CPU usage in seconds`,
        `# TYPE screenlog_cpu_seconds counter`,
        `screenlog_cpu_seconds{type="user"} ${cpuUsage.user / 1e6}`,
        `screenlog_cpu_seconds{type="system"} ${cpuUsage.system / 1e6}`,
        ``,
        `# HELP screenlog_store_counts Store record counts`,
        `# TYPE screenlog_store_counts gauge`,
        `screenlog_store_counts{type="users"} ${store.users.length}`,
        `screenlog_store_counts{type="media"} ${store.media.length}`,
        `screenlog_store_counts{type="library"} ${store.library.length}`,
        `screenlog_store_counts{type="reviews"} ${store.reviews.filter((r) => !r.deleted).length}`,
        `screenlog_store_counts{type="testimonials"} ${store.testimonials.length}`,
        `screenlog_store_counts{type="tickets"} ${store.tickets.length}`,
      ].join('\n');

      res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
      res.send(metrics);
    } catch (err) {
      logger.error({ err }, 'Metrics collection failed');
      res.status(500).send('Error collecting metrics');
    }
  });

  app.use(express.json({ limit: '2mb' }));

  // Mount the unified API router
  app.use('/api', createApiRouter());

  // 404 fallback for unmatched API routes (before Vite/static catch-all)
  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, error: 'Ruta de API no encontrada.', code: 'NOT_FOUND' });
  });

  // Sentry error handler (v11 API, must be after routes and before custom error handler)
  if (isSentryInitialized()) {
    Sentry.setupExpressErrorHandler(app, {
      shouldHandleError(error) {
        const status = (error as { status?: number; statusCode?: number })?.status
          ?? (error as { status?: number; statusCode?: number })?.statusCode;
        return status !== 404;
      },
    });
  }

  // Error handler for API routes
  app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    logger.error({ err }, 'API Error');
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
        allowedHosts: ['.run.app', '.ai.studio', 'localhost', '127.0.0.1'],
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

  server.on('error', (err: NodeJS.ErrnoException) => {
    logger.error({ err, port: PORT, host: HOST }, 'HTTP server error');
    process.exit(1);
  });

  server.listen(PORT, HOST, () => {
    console.log(`TakeVault Server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});

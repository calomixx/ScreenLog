import * as Sentry from '@sentry/node';

const SENTRY_DSN = process.env.SENTRY_DSN;
const ENVIRONMENT = process.env.NODE_ENV || 'development';
let sentryInitialized = false;

export function initSentry() {
  if (!SENTRY_DSN || SENTRY_DSN === 'your-sentry-dsn-here') {
    console.warn('[Sentry] DSN not configured, skipping initialization');
    return;
  }

  Sentry.init({
    dsn: SENTRY_DSN,
    environment: ENVIRONMENT,
    integrations: [
      Sentry.httpIntegration(),
      Sentry.expressIntegration(),
      Sentry.consoleIntegration(),
    ],
    tracesSampleRate: ENVIRONMENT === 'production' ? 0.1 : 1.0,
    beforeSend(event) {
      // Filter out health check noise
      if (event.request?.url?.includes('/health') || event.request?.url?.includes('/healthz')) {
        return null;
      }
      // Remove sensitive data
      if (event.request?.cookies) {
        delete event.request.cookies;
      }
      if (event.request?.headers?.authorization) {
        delete event.request.headers.authorization;
      }
      return event;
    },
  });

  sentryInitialized = true;
  console.log('[Sentry] Server initialized for', ENVIRONMENT);
}

export function isSentryInitialized(): boolean {
  return sentryInitialized;
}

export function captureError(error: Error, context?: Record<string, unknown>) {
  if (!sentryInitialized) return;
  Sentry.captureException(error, { extra: context });
}

export function captureMessage(message: string, level: Sentry.SeverityLevel = 'info', context?: Record<string, unknown>) {
  if (!sentryInitialized) return;
  Sentry.captureMessage(message, { level, extra: context });
}

export function setUserContext(user: { id: string; email?: string; username?: string; role?: string } | null) {
  if (!sentryInitialized) return;
  if (user) {
    Sentry.setUser({ id: user.id, email: user.email, username: user.username, role: user.role });
  } else {
    Sentry.setUser(null);
  }
}

export { Sentry };
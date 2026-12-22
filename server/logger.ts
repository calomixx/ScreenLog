import pino from 'pino';

const ENVIRONMENT = process.env.NODE_ENV || 'development';
const LOG_LEVEL = process.env.LOG_LEVEL || (ENVIRONMENT === 'production' ? 'info' : 'debug');

const transport = ENVIRONMENT === 'production'
  ? undefined
  : {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'HH:MM:ss Z',
        ignore: 'pid,hostname',
      },
    };

export const logger = pino({
  level: LOG_LEVEL,
  transport,
  base: {
    env: ENVIRONMENT,
    service: 'screenlog-api',
  },
  formatters: {
    level(label) {
      return { level: label };
    },
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export function createChildLogger(bindings: Record<string, unknown>) {
  return logger.child(bindings);
}

export function logRequest(req: any, res: any, next: any) {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    const log = logger.child({
      req: {
        method: req.method,
        url: req.url,
        ip: req.ip,
        userAgent: req.get('user-agent'),
      },
      res: {
        statusCode: res.statusCode,
      },
      duration,
    });

    if (res.statusCode >= 500) {
      log.error({ err: new Error(`HTTP ${res.statusCode}`) }, 'Server error');
    } else if (res.statusCode >= 400) {
      log.warn('Client error');
    } else {
      log.info('Request completed');
    }
  });
  next();
}

export function logError(err: Error, context?: Record<string, unknown>) {
  logger.error({ err, ...context }, err.message);
}

export function logInfo(message: string, context?: Record<string, unknown>) {
  logger.info(context, message);
}

export function logWarn(message: string, context?: Record<string, unknown>) {
  logger.warn(context, message);
}

export function logDebug(message: string, context?: Record<string, unknown>) {
  logger.debug(context, message);
}

export default logger;
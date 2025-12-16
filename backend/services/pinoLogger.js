import pino from 'pino';
import { isProduction, NODE_ENV } from '../envConfig.js';

/**
 * Create structured logger using pino
 */
const logger = pino({
  level: process.env.LOG_LEVEL || (isProduction ? 'info' : 'debug'),
  transport: isProduction
    ? undefined // Use default JSON in production
    : {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'HH:MM:ss Z',
          ignore: 'pid,hostname'
        }
      },
  base: {
    env: NODE_ENV
  },
  formatters: {
    level: (label) => {
      return { level: label };
    }
  }
});

/**
 * Create child logger with request context
 */
export function createRequestLogger(requestId, timestamp) {
  return logger.child({
    requestId,
    timestamp
  });
}

export default logger;


import pinoHttp from 'pino-http';
import { createRequestLogger } from '../services/pinoLogger.js';
import { requestIdMiddleware } from './requestId.js';
import logger from '../services/pinoLogger.js';

/**
 * Create pino-http middleware with request ID support
 * Returns array of middleware: [requestIdMiddleware, pinoHttpMiddleware]
 */
export function createPinoHttpMiddleware() {
  const pinoMiddleware = pinoHttp({
    logger,
    genReqId: (req) => req.id || 'unknown',
    customLogLevel: (req, res) => {
      if (res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
    customSuccessMessage: (req, res) => {
      return `${req.method} ${req.url} ${res.statusCode}`;
    },
    customErrorMessage: (req, res, err) => {
      return `${req.method} ${req.url} ${res.statusCode} - ${err.message}`;
    },
    customProps: (req) => {
      return {
        requestId: req.id,
        timestamp: req.timestamp
      };
    }
  });

  // Wrap pino middleware to attach request logger
  const wrappedPinoMiddleware = (req, res, next) => {
    // Attach logger to request for use in routes
    req.logger = createRequestLogger(req.id, req.timestamp);
    pinoMiddleware(req, res, next);
  };

  return [requestIdMiddleware, wrappedPinoMiddleware];
}


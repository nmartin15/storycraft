import { randomUUID } from 'crypto';

/**
 * Middleware to add request ID and timestamp for traceability
 */
export function requestIdMiddleware(req, res, next) {
  req.id = randomUUID();
  req.timestamp = new Date().toISOString();
  
  // Add request ID to response header
  res.setHeader('X-Request-ID', req.id);
  
  next();
}


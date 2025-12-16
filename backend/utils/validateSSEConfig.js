/**
 * Validates that SSE endpoints are properly configured
 * This should be called at server startup to catch configuration issues early
 */

import logger from '../services/pinoLogger.js';

/**
 * Check if a middleware is compatible with SSE
 * @param {string} middlewareName - Name of the middleware
 * @param {Function} checkFn - Function that returns true if middleware is safe for SSE
 * @returns {boolean}
 */
function checkMiddlewareCompatibility(middlewareName, checkFn) {
  try {
    const isCompatible = checkFn();
    if (!isCompatible) {
      logger.warn({ middleware: middlewareName }, `⚠️  ${middlewareName} may interfere with SSE - verify it excludes /api/progress routes`);
      return false;
    }
    return true;
  } catch (error) {
    logger.error({ err: error, middleware: middlewareName }, `❌ Error checking ${middlewareName} compatibility`);
    return false;
  }
}

/**
 * Validate SSE configuration at startup
 * @param {express.Application} app - Express app instance
 */
export function validateSSEConfig(app) {
  logger.info('🔍 Validating SSE configuration...');
  
  const issues = [];
  
  // Check 1: Compression middleware should exclude /api/progress
  // This is checked by looking at the middleware stack
  // We can't easily introspect the filter function, so we'll document it
  
  // Check 2: Verify SSE route exists
  const routes = [];
  app._router?.stack?.forEach((middleware) => {
    if (middleware.route) {
      routes.push(middleware.route.path);
    } else if (middleware.regexp && middleware.regexp.toString().includes('progress')) {
      routes.push('(progress route found)');
    }
  });
  
  if (!routes.some(r => r.includes('progress'))) {
    issues.push('SSE route /api/progress not found in route stack');
  }
  
  // Check 3: Verify required headers are documented
  // This is a documentation check - actual headers are set in progressTracker.js
  
  if (issues.length > 0) {
    logger.warn({ issues }, '⚠️  SSE configuration issues detected');
    issues.forEach(issue => logger.warn(issue));
  } else {
    logger.info('✅ SSE configuration validated');
  }
  
  // Document known requirements
  logger.info({
    requirements: [
      'Compression middleware must exclude /api/progress',
      'pino-http middleware must exclude /api/progress',
      'SSE headers must be set: Content-Type, Cache-Control, Connection',
      'Headers must be flushed immediately with res.flushHeaders()',
      'Response must not be ended (keep connection open)'
    ]
  }, '📋 SSE Requirements Checklist');
  
  return issues.length === 0;
}


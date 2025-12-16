import { randomUUID } from 'crypto';
import { isProduction } from '../envConfig.js';
import logger from '../services/pinoLogger.js';

/**
 * Generate a unique error ID for tracking
 */
function generateErrorId() {
  return randomUUID();
}

/**
 * Error handling middleware
 * Hides stack traces in production and returns generic error messages with unique IDs
 */
export function errorHandler(err, req, res, next) {
  const errorId = generateErrorId();
  
  // Log full error details (including stack) for debugging
  const requestLogger = req.logger || logger;
  requestLogger.error({
    err,
    errorId,
    path: req.path,
    method: req.method,
    ip: req.ip,
    requestId: req.id
  }, 'Unhandled error');

  // Determine status code
  const statusCode = err.statusCode || err.status || 500;

  // Prepare error response
  const errorResponse = {
    error: 'Internal server error',
    errorId,
    timestamp: new Date().toISOString()
  };

  // Only include message and stack in development
  if (!isProduction) {
    errorResponse.message = err.message;
    if (err.stack) {
      errorResponse.stack = err.stack;
    }
  } else {
    // In production, provide generic message
    errorResponse.message = 'An unexpected error occurred. Please contact support with the error ID.';
  }

  // Include validation errors if present
  if (err.validationErrors) {
    errorResponse.validationErrors = err.validationErrors;
  }

  res.status(statusCode).json(errorResponse);
}


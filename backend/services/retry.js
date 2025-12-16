/**
 * Retry Utility with Exponential Backoff
 * 
 * Handles transient errors (429, timeouts, network errors) with exponential backoff
 */

import logger from './logger.js';
import config from './config.js';

/**
 * Check if an error is retryable
 */
function isRetryableError(error) {
  if (!error) return false;
  
  const message = error.message?.toLowerCase() || '';
  const status = error.status || error.statusCode;
  
  // Rate limit errors
  if (status === 429 || message.includes('rate limit')) {
    return true;
  }
  
  // Timeout errors
  if (message.includes('timeout') || message.includes('aborted') || error.name === 'AbortError') {
    return true;
  }
  
  // Network errors
  if (message.includes('network') || message.includes('econnreset') || message.includes('enotfound')) {
    return true;
  }
  
  // Server errors (5xx)
  if (status >= 500 && status < 600) {
    return true;
  }
  
  // OpenAI specific retryable errors
  if (message.includes('server_error') || message.includes('overloaded')) {
    return true;
  }
  
  // Anthropic specific retryable errors
  if (message.includes('overloaded') || message.includes('internal_error')) {
    return true;
  }
  
  return false;
}

/**
 * Calculate delay for exponential backoff
 * @param {number} attempt - Current attempt number (0-indexed)
 * @param {number} baseDelay - Base delay in milliseconds
 * @returns {number} Delay in milliseconds
 */
function calculateDelay(attempt, baseDelay) {
  // Exponential backoff: baseDelay * 2^attempt
  // With jitter to avoid thundering herd
  const exponentialDelay = baseDelay * Math.pow(2, attempt);
  const jitter = Math.random() * 0.3 * exponentialDelay; // 0-30% jitter
  return Math.min(exponentialDelay + jitter, 30000); // Cap at 30 seconds
}

/**
 * Retry a function with exponential backoff
 * @param {Function} fn - Async function to retry
 * @param {Object} options - Retry options
 * @param {number} options.maxRetries - Maximum number of retries (default: from config)
 * @param {number} options.baseDelay - Base delay in ms (default: from config)
 * @param {string} options.context - Context for logging (e.g., 'OpenAI API call')
 * @returns {Promise} Result of the function
 */
export async function withRetry(fn, options = {}) {
  const maxRetries = options.maxRetries ?? config.ai.maxRetries;
  const baseDelay = options.baseDelay ?? config.ai.retryDelay;
  const context = options.context || 'Operation';
  
  let lastError;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await fn();
      if (attempt > 0) {
        logger.info('retry', `${context} succeeded after ${attempt} retries`, { 
          context, 
          attempts: attempt + 1 
        });
      }
      return result;
    } catch (error) {
      lastError = error;
      
      // Check if error is retryable
      if (!isRetryableError(error)) {
        logger.debug('retry', `${context} failed with non-retryable error`, { 
          context, 
          error: error.message,
          attempt: attempt + 1
        });
        throw error;
      }
      
      // If this was the last attempt, throw the error
      if (attempt >= maxRetries) {
        logger.error('retry', `${context} failed after ${maxRetries} retries`, { 
          context, 
          error: error.message,
          totalAttempts: attempt + 1
        });
        throw error;
      }
      
      // Calculate delay and wait
      const delay = calculateDelay(attempt, baseDelay);
      logger.warn('retry', `${context} failed, retrying`, { 
        context, 
        error: error.message,
        attempt: attempt + 1,
        maxRetries,
        delayMs: Math.round(delay)
      });
      
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  // Should never reach here, but just in case
  throw lastError;
}

export default { withRetry, isRetryableError };


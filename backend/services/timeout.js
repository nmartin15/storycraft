/**
 * Timeout Utility
 * 
 * Wraps async operations with configurable timeouts using AbortController
 */

import logger from './logger.js';
import config from './config.js';

/**
 * Create a timeout promise that rejects after specified milliseconds
 * @param {number} ms - Milliseconds to wait
 * @param {string} message - Error message
 * @returns {Promise} Promise that rejects after timeout
 */
function createTimeout(ms, message = 'Operation timed out') {
  return new Promise((_, reject) => {
    setTimeout(() => {
      reject(new Error(message));
    }, ms);
  });
}

/**
 * Wrap a promise with a timeout
 * @param {Promise} promise - Promise to wrap
 * @param {number} timeoutMs - Timeout in milliseconds
 * @param {string} context - Context for logging
 * @returns {Promise} Promise that rejects if timeout is exceeded
 */
export async function withTimeout(promise, timeoutMs, context = 'Operation') {
  const timeoutPromise = createTimeout(timeoutMs, `${context} timed out after ${timeoutMs}ms`);
  
  try {
    const result = await Promise.race([promise, timeoutPromise]);
    return result;
  } catch (error) {
    if (error.message.includes('timed out')) {
      logger.warn('timeout', `${context} timed out`, { 
        context, 
        timeoutMs 
      });
    }
    throw error;
  }
}

/**
 * Create an AbortController with timeout
 * @param {number} timeoutMs - Timeout in milliseconds
 * @returns {Object} { controller, signal, cleanup }
 */
export function createAbortController(timeoutMs) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => {
    controller.abort();
  }, timeoutMs);
  
  return {
    controller,
    signal: controller.signal,
    cleanup: () => clearTimeout(timeoutId)
  };
}

export default { withTimeout, createAbortController };


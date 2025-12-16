/**
 * Async handler wrapper to catch async errors in route handlers
 * @param {Function} fn - Async route handler function
 * @returns {Function} - Wrapped handler that catches errors
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}


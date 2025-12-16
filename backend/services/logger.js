/**
 * Centralized Logging Service
 * 
 * Replaces scattered fetch calls with a clean, configurable logging interface.
 * Supports telemetry endpoint and console logging.
 */

const TELEMETRY_ENABLED = process.env.ENABLE_TELEMETRY === 'true' || process.env.ENABLE_TELEMETRY === '1';
const TELEMETRY_ENDPOINT = process.env.TELEMETRY_ENDPOINT || 'http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388';
const LOG_LEVEL = process.env.LOG_LEVEL || 'info'; // 'debug', 'info', 'warn', 'error'

// Log level hierarchy
const LOG_LEVELS = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3
};

const currentLogLevel = LOG_LEVELS[LOG_LEVEL] ?? 1;

/**
 * Redact sensitive data from log payloads
 */
function redactSensitiveData(data) {
  if (!data || typeof data !== 'object') return data;
  
  const redacted = { ...data };
  const sensitiveKeys = ['apiKey', 'api_key', 'key', 'password', 'token', 'secret', 'prompt', 'input'];
  
  for (const key of Object.keys(redacted)) {
    const lowerKey = key.toLowerCase();
    if (sensitiveKeys.some(sk => lowerKey.includes(sk))) {
      redacted[key] = '[REDACTED]';
    }
  }
  
  // Truncate long strings
  for (const key of Object.keys(redacted)) {
    if (typeof redacted[key] === 'string' && redacted[key].length > 500) {
      redacted[key] = redacted[key].substring(0, 500) + '... [TRUNCATED]';
    }
  }
  
  return redacted;
}

/**
 * Send telemetry event (non-blocking)
 */
async function sendTelemetry(level, location, message, data = {}, metadata = {}) {
  if (!TELEMETRY_ENABLED) return;
  
  const payload = {
    level,
    location,
    message,
    data: redactSensitiveData(data),
    timestamp: Date.now(),
    sessionId: metadata.sessionId || 'default-session',
    runId: metadata.runId || 'default-run',
    hypothesisId: metadata.hypothesisId || 'A',
    ...metadata
  };
  
  // Fire and forget - don't block on telemetry
  fetch(TELEMETRY_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }).catch(() => {
    // Silently fail - telemetry shouldn't break the app
  });
}

/**
 * Log to console
 */
function logToConsole(level, location, message, data) {
  const timestamp = new Date().toISOString();
  const prefix = `[${timestamp}] [${level.toUpperCase()}] [${location}]`;
  
  if (data && Object.keys(data).length > 0) {
    console[level === 'error' ? 'error' : 'log'](`${prefix} ${message}`, data);
  } else {
    console[level === 'error' ? 'error' : 'log'](`${prefix} ${message}`);
  }
}

/**
 * Base log function
 */
function log(level, location, message, data = {}, metadata = {}) {
  // Check log level
  if (LOG_LEVELS[level] < currentLogLevel) {
    return;
  }
  
  // Console logging (always enabled for errors)
  if (level === 'error' || LOG_LEVEL !== 'silent') {
    logToConsole(level, location, message, data);
  }
  
  // Telemetry (if enabled)
  sendTelemetry(level, location, message, data, metadata);
}

/**
 * Logger API
 */
export const logger = {
  debug(location, message, data = {}, metadata = {}) {
    log('debug', location, message, data, metadata);
  },
  
  info(location, message, data = {}, metadata = {}) {
    log('info', location, message, data, metadata);
  },
  
  warn(location, message, data = {}, metadata = {}) {
    log('warn', location, message, data, metadata);
  },
  
  error(location, message, data = {}, metadata = {}) {
    log('error', location, message, data, metadata);
  },
  
  // Convenience method for tracking function entry
  entry(location, data = {}, metadata = {}) {
    this.debug(location, 'Entry', data, metadata);
  },
  
  // Convenience method for tracking function exit
  exit(location, data = {}, metadata = {}) {
    this.debug(location, 'Exit', data, metadata);
  }
};

export default logger;


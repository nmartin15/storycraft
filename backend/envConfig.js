import dotenv from 'dotenv';

// Load environment variables first
dotenv.config();

/**
 * Environment configuration and validation
 */
const NODE_ENV = process.env.NODE_ENV || 'development';
const PORT = parseInt(process.env.PORT || '3001', 10);
const isProduction = NODE_ENV === 'production';

/**
 * Required secrets for production
 */
const REQUIRED_SECRETS = {
  // Add secrets here as they become required
  // Example: AI_API_KEY: 'AI_API_KEY is required in production'
};

/**
 * Validate environment configuration
 * @throws {Error} If validation fails
 */
export function validateEnv() {
  const errors = [];

  // Validate required secrets in production
  if (isProduction) {
    for (const [key, message] of Object.entries(REQUIRED_SECRETS)) {
      if (!process.env[key]) {
        errors.push(message || `${key} is required in production`);
      }
    }
  }

  // Validate PORT
  if (isNaN(PORT) || PORT < 1 || PORT > 65535) {
    errors.push(`Invalid PORT: ${process.env.PORT}. Must be a number between 1 and 65535.`);
  }

  // Validate ALLOWED_ORIGINS in production
  if (isProduction) {
    const allowedOrigins = process.env.ALLOWED_ORIGINS;
    if (!allowedOrigins || allowedOrigins.trim() === '') {
      errors.push('ALLOWED_ORIGINS is required in production for CORS security');
    } else {
      // Validate origins format
      const origins = allowedOrigins.split(',').map(o => o.trim()).filter(Boolean);
      if (origins.length === 0) {
        errors.push('ALLOWED_ORIGINS must contain at least one valid origin');
      }
    }
  }

  if (errors.length > 0) {
    const errorMessage = `❌ Environment validation failed:\n${errors.map(e => `  - ${e}`).join('\n')}`;
    throw new Error(errorMessage);
  }
}

/**
 * Get CORS origins based on environment
 */
export function getCorsOrigins() {
  if (!isProduction) {
    return true; // Allow all origins in development
  }

  const allowedOrigins = process.env.ALLOWED_ORIGINS;
  if (!allowedOrigins) {
    return ['http://localhost:3000']; // Fallback
  }

  return allowedOrigins
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);
}

export {
  NODE_ENV,
  PORT,
  isProduction
};


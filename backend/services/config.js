/**
 * Configuration Registry
 * 
 * Centralizes environment variable parsing, validation, and defaults.
 * Provides type-safe access to configuration with helpful error messages.
 */

/**
 * Get string config with default
 */
function getString(key, defaultValue, required = false) {
  const value = process.env[key];
  
  if (!value) {
    if (required) {
      throw new Error(`Required environment variable ${key} is not set`);
    }
    return defaultValue;
  }
  
  return value;
}

/**
 * Get number config with default
 */
function getNumber(key, defaultValue, required = false) {
  const value = process.env[key];
  
  if (!value) {
    if (required) {
      throw new Error(`Required environment variable ${key} is not set`);
    }
    return defaultValue;
  }
  
  const num = Number(value);
  if (isNaN(num)) {
    throw new Error(`Environment variable ${key} must be a number, got: ${value}`);
  }
  
  return num;
}

/**
 * Get boolean config with default
 */
function getBoolean(key, defaultValue, required = false) {
  const value = process.env[key];
  
  if (!value) {
    if (required) {
      throw new Error(`Required environment variable ${key} is not set`);
    }
    return defaultValue;
  }
  
  const lower = value.toLowerCase();
  return lower === 'true' || lower === '1' || lower === 'yes';
}

/**
 * Validate that at least one API key is configured
 */
function validateApiConfig() {
  const hasOpenAI = !!process.env.OPENAI_API_KEY || !!process.env.AI_API_KEY;
  const hasAnthropic = !!process.env.ANTHROPIC_API_KEY || !!process.env.AI_API_KEY;
  const apiType = (process.env.AI_API_TYPE || 'openai').toLowerCase();
  
  if (apiType === 'openai' && !hasOpenAI) {
    throw new Error('OPENAI_API_KEY or AI_API_KEY must be set when AI_API_TYPE=openai');
  }
  
  if (apiType === 'anthropic' && !hasAnthropic) {
    throw new Error('ANTHROPIC_API_KEY or AI_API_KEY must be set when AI_API_TYPE=anthropic');
  }
}

/**
 * Configuration object
 */
export const config = {
  // AI API Configuration
  ai: {
    apiType: getString('AI_API_TYPE', 'openai').toLowerCase(),
    apiKey: getString('AI_API_KEY', null),
    openaiApiKey: getString('OPENAI_API_KEY', null),
    anthropicApiKey: getString('ANTHROPIC_API_KEY', null),
    openaiModel: getString('OPENAI_MODEL', 'gpt-4o-mini'),
    anthropicModel: getString('ANTHROPIC_MODEL', 'claude-3-5-sonnet-20241022'),
    temperature: getNumber('AI_TEMPERATURE', 0.8),
    timeout: getNumber('AI_TIMEOUT_MS', 120000), // 2 minutes default
    maxRetries: getNumber('AI_MAX_RETRIES', 3),
    retryDelay: getNumber('AI_RETRY_DELAY_MS', 1000), // Base delay for exponential backoff
  },
  
  // Token limits per file type
  tokens: {
    idea: getNumber('TOKENS_IDEA', 2000),
    characters: getNumber('TOKENS_CHARACTERS', 3000),
    world: getNumber('TOKENS_WORLD', 2500),
    beats: getNumber('TOKENS_BEATS', 2000),
    scenes: getNumber('TOKENS_SCENES', 3000),
    onesheet: getNumber('TOKENS_ONESHEET', 2000),
    dialogue: getNumber('TOKENS_DIALOGUE', 3000),
    screenplay: getNumber('TOKENS_SCREENPLAY', 4000),
  },
  
  // Generation delays (to avoid rate limiting)
  delays: {
    apiDelay: getNumber('API_DELAY_MS', 1000), // Between file generations
    sceneDelay: getNumber('SCENE_DELAY_MS', 2000), // Between scene generations
  },
  
  // Logging
  logging: {
    enabled: getBoolean('ENABLE_TELEMETRY', false),
    level: getString('LOG_LEVEL', 'info'),
    endpoint: getString('TELEMETRY_ENDPOINT', 'http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388'),
  },
  
  // Template caching
  cache: {
    enabled: getBoolean('ENABLE_TEMPLATE_CACHE', true),
    maxSize: getNumber('TEMPLATE_CACHE_MAX_SIZE', 100), // Max cached templates
  },
  
  /**
   * Get token limit for a file type
   */
  getTokenLimit(fileType) {
    return this.tokens[fileType] || 2500;
  },
  
  /**
   * Get effective API key based on API type
   */
  getApiKey() {
    const { apiType, apiKey, openaiApiKey, anthropicApiKey } = this.ai;
    
    // If generic key is set, use it
    if (apiKey) {
      return apiKey;
    }
    
    // Otherwise use type-specific key
    if (apiType === 'openai' && openaiApiKey) {
      return openaiApiKey;
    }
    
    if (apiType === 'anthropic' && anthropicApiKey) {
      return anthropicApiKey;
    }
    
    return null;
  },
  
  /**
   * Validate configuration at startup
   */
  validate() {
    // Only validate API config if we're actually using AI (not in test mode)
    if (process.env.NODE_ENV !== 'test') {
      try {
        validateApiConfig();
      } catch (error) {
        // Don't throw in development - just warn
        if (process.env.NODE_ENV === 'production') {
          throw error;
        }
        console.warn('API configuration warning:', error.message);
      }
    }
  }
};

// Validate on import (but don't fail in test mode)
if (process.env.NODE_ENV !== 'test') {
  config.validate();
}

export default config;


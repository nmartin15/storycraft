import rateLimit from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOG_PATH = path.join(__dirname, '../../.cursor/debug.log');

/**
 * Rate limiting configuration
 * 
 * Pricing tiers:
 * - Free: 10 generations/month (for testing)
 * - Basic ($9/month): 50 generations/month
 * - Pro ($19/month): 150 generations/month
 * - Unlimited ($39/month): 500 generations/month
 * 
 * API Cost Analysis:
 * - Average generation: ~2000 input tokens + ~1500 output tokens
 * - GPT-4 cost: ~$0.15 per generation
 * - 50 generations = $7.50 API cost
 * - 100 generations = $15 API cost
 * 
 * Pricing includes 3-4x markup for:
 * - API costs
 * - Infrastructure
 * - Support
 * - Profit margin
 */

// Helper to calculate safe monthly window (24 days to avoid 32-bit overflow)
const MONTH_WINDOW_MS = 24 * 24 * 60 * 60 * 1000; // 24 days (safe for 32-bit int)

// Default rate limiter (for unauthenticated/free tier)
export const defaultLimiter = rateLimit({
  windowMs: MONTH_WINDOW_MS, // 24 days (safe limit)
  max: 10, // 10 requests per month (free tier)
  message: {
    error: 'Rate limit exceeded',
    message: 'You have reached your monthly generation limit. Upgrade to continue.',
    limit: 10,
    resetTime: new Date(Date.now() + MONTH_WINDOW_MS)
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Use user ID or IP for tracking
  keyGenerator: (req) => {
    return req.headers['x-user-id'] || req.ip || 'anonymous';
  }
});

// Tier-based rate limiters
export const tierLimits = {
  free: {
    windowMs: MONTH_WINDOW_MS, // 24 days (safe limit)
    max: 10,
    price: 0
  },
  basic: {
    windowMs: MONTH_WINDOW_MS,
    max: 50,
    price: 9
  },
  pro: {
    windowMs: MONTH_WINDOW_MS,
    max: 150,
    price: 19
  },
  unlimited: {
    windowMs: MONTH_WINDOW_MS,
    max: 500,
    price: 39
  }
};

/**
 * Create rate limiter for a specific tier
 */
export function createTierLimiter(tier = 'free') {
  const config = tierLimits[tier] || tierLimits.free;
  
  return rateLimit({
    windowMs: config.windowMs,
    max: config.max,
    message: {
      error: 'Rate limit exceeded',
      message: `You have reached your ${tier} tier limit (${config.max} generations/month). Upgrade to continue.`,
      limit: config.max,
      tier: tier,
      upgradeOptions: getUpgradeOptions(tier)
    },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
      return req.headers['x-user-id'] || req.ip || 'anonymous';
    }
  });
}

/**
 * Get upgrade options for a tier
 */
function getUpgradeOptions(currentTier) {
  const tiers = ['free', 'basic', 'pro', 'unlimited'];
  const currentIndex = tiers.indexOf(currentTier);
  
  return tiers.slice(currentIndex + 1).map(tier => ({
    tier,
    ...tierLimits[tier]
  }));
}

// Cache limiters by tier to avoid creating new instances per request
// IMPORTANT: All limiters must be created at app initialization, not during request handling
const limiterCache = new Map();

// Pre-initialize all tier limiters at module load time (app initialization)
// This ensures they're created before any requests are handled
Object.keys(tierLimits).forEach(tier => {
  limiterCache.set(tier, createTierLimiter(tier));
});

/**
 * Middleware to check user tier and apply appropriate limiter
 * In production, this would check a database for user subscription
 */
export function tierBasedLimiter(req, res, next) {
  // #region agent log
  const sessionId = 'debug-session';
  const runId = 'run1';
  try {
    const logEntry = JSON.stringify({location:'rateLimiter.js:116',message:'tierBasedLimiter entry',data:{userTier:req.headers['x-user-tier']||'free',ip:req.ip,limiterCacheSize:limiterCache.size},timestamp:Date.now(),sessionId,runId,hypothesisId:'A'}) + '\n';
    fs.appendFileSync(LOG_PATH, logEntry, 'utf8');
  } catch(e) {}
  // #endregion
  
  // For now, use default limiter
  // In production, check user's subscription tier from database
  const userTier = req.headers['x-user-tier'] || 'free';
  
  // #region agent log
  try {
    const logEntry = JSON.stringify({location:'rateLimiter.js:127',message:'Using pre-initialized limiter',data:{userTier,limiterCacheSize:limiterCache.size},timestamp:Date.now(),sessionId,runId,hypothesisId:'A'}) + '\n';
    fs.appendFileSync(LOG_PATH, logEntry, 'utf8');
  } catch(e) {}
  // #endregion
  
  // Get pre-initialized limiter from cache (all limiters created at app startup)
  const limiter = limiterCache.get(userTier) || limiterCache.get('free');
  
  if (!limiter) {
    // Fallback: should never happen since we pre-initialize all tiers
    console.error(`[rateLimiter] No limiter found for tier: ${userTier}, using default`);
    return defaultLimiter(req, res, next);
  }
  
  return limiter(req, res, next);
}


import express from 'express';

const router = express.Router();

/**
 * Get usage information for the current user
 * GET /api/usage
 * Headers: x-user-id, x-user-tier
 */
router.get('/', (req, res) => {
  // In production, this would query a database
  // For now, return mock data based on headers
  
  const userTier = req.headers['x-user-tier'] || 'free';
  const userId = req.headers['x-user-id'] || req.ip || 'anonymous';
  
  // Mock usage data - in production, query database
  const tierLimits = {
    free: { max: 10, price: 0 },
    basic: { max: 50, price: 9 },
    pro: { max: 150, price: 19 },
    unlimited: { max: 500, price: 39 }
  };
  
  const tier = tierLimits[userTier] || tierLimits.free;
  
  // In production, get actual usage from database
  const usage = {
    tier: userTier,
    used: 0, // TODO: Query database for actual usage
    limit: tier.max,
    remaining: tier.max,
    resetDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
    price: tier.price
  };
  
  res.json({
    success: true,
    usage
  });
});

export default router;


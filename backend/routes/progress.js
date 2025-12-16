import express from 'express';
import { progressTracker } from '../services/progressTracker.js';

const router = express.Router();

/**
 * SSE endpoint for progress updates
 * GET /api/progress/:clientId
 */
router.get('/:clientId', (req, res) => {
  const { clientId } = req.params;
  
  // Register client for progress updates
  progressTracker.registerClient(clientId, res);

  // Send keep-alive ping every 30 seconds
  const keepAliveInterval = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch (error) {
      clearInterval(keepAliveInterval);
      progressTracker.unregisterClient(clientId);
    }
  }, 30000);

  // Clean up on close
  res.on('close', () => {
    clearInterval(keepAliveInterval);
    progressTracker.unregisterClient(clientId);
  });
});

export default router;


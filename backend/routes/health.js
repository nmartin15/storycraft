import express from 'express';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';
import { isFrontendBuilt } from '../utils/staticServer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORY_DIR = path.join(__dirname, '../../story');

const router = express.Router();

/**
 * Health check endpoint with service status
 * GET /api/health
 */
router.get('/', async (req, res) => {
  const health = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    services: {
      api: 'ok',
      filesystem: 'unknown',
      frontend: 'unknown'
    }
  };

  // Check filesystem access
  try {
    await fs.ensureDir(STORY_DIR);
    health.services.filesystem = 'ok';
  } catch (error) {
    health.services.filesystem = 'error';
    health.status = 'degraded';
  }

  // Check frontend build
  try {
    const frontendBuilt = await isFrontendBuilt();
    health.services.frontend = frontendBuilt ? 'ok' : 'building';
    if (!frontendBuilt) {
      health.status = 'degraded';
    }
  } catch (error) {
    health.services.frontend = 'error';
    health.status = 'degraded';
  }

  // Check external services (if needed in future)
  // Example: health.services.database = await checkDatabase();
  // Example: health.services.cache = await checkCache();

  const statusCode = health.status === 'ok' ? 200 : 503;
  res.status(statusCode).json(health);
});

export default router;


import express from 'express';
import generateRoutes from './generate.js';
import fileRoutes from './files.js';
import usageRoutes from './usage.js';
import validationRoutes from './validation.js';
import progressRoutes from './progress.js';
import exportRoutes from './export.js';
import healthRoutes from './health.js';

const router = express.Router();

// Health check (no auth needed)
router.use('/health', healthRoutes);

// Mount all API routes
router.use('/generate', generateRoutes);
router.use('/files', fileRoutes);
router.use('/usage', usageRoutes);
router.use('/validation', validationRoutes);
router.use('/progress', progressRoutes);
router.use('/export', exportRoutes);

export default router;


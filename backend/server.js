import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { validateEnv, getCorsOrigins, NODE_ENV, PORT, isProduction } from './envConfig.js';
import apiRoutes from './routes/index.js';
import { setupStaticServing } from './utils/staticServer.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createPinoHttpMiddleware } from './middleware/pinoHttp.js';
import { validateSSEConfig } from './utils/validateSSEConfig.js';
import logger from './services/pinoLogger.js';

// Validate environment at startup
try {
  validateEnv();
} catch (error) {
  logger.fatal({ err: error }, 'Environment validation failed');
  process.exit(1);
}

const app = express();

// ============================================================================
// Security Middleware
// ============================================================================

// Helmet for security headers
// In development, completely disable CSP to avoid blocking dev tools and eval
// In production, use a permissive CSP that allows necessary features
const helmetConfig = {
  contentSecurityPolicy: false, // Always disable CSP for now (can be re-enabled in production if needed)
  crossOriginEmbedderPolicy: false // Allow embedding if needed
};

// Only apply CSP in production if explicitly enabled
if (isProduction && process.env.ENABLE_CSP === 'true') {
  helmetConfig.contentSecurityPolicy = {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'"], // Allow eval for build tools
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", "ws:", "wss:", "http://localhost:*"], // Allow WebSocket and SSE
      fontSrc: ["'self'", "data:"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  };
}

app.use(helmet(helmetConfig));

// CORS configuration - enforce explicit origins in production
app.use(cors({
  origin: getCorsOrigins(),
  credentials: true
}));

// ============================================================================
// Performance Middleware
// ============================================================================

// Compression for response performance
// Exclude SSE endpoints from compression (compression buffers responses, breaking SSE)
const compressionMiddleware = compression({
  filter: (req, res) => {
    // Don't compress SSE endpoints
    if (req.path && req.path.startsWith('/api/progress')) {
      return false;
    }
    // Use default compression filter for other routes
    return compression.filter(req, res);
  }
});
app.use(compressionMiddleware);

// ============================================================================
// Observability Middleware
// ============================================================================

// Structured logging with request IDs (replaces morgan)
// Exclude SSE endpoints from HTTP logging (pino-http can interfere with streaming)
const [requestIdMiddleware, pinoHttpMiddleware] = createPinoHttpMiddleware();
app.use(requestIdMiddleware);
app.use((req, res, next) => {
  // Skip pino-http for SSE endpoints to avoid interfering with streaming
  if (req.path.startsWith('/api/progress')) {
    return next();
  }
  return pinoHttpMiddleware(req, res, next);
});

// ============================================================================
// Body Parsing
// ============================================================================

app.use(express.json({ limit: '10mb' }));
app.use(express.text({ type: 'text/plain', limit: '10mb' }));

// ============================================================================
// API Routes
// ============================================================================

// Mount all API routes at once
app.use('/api', (req, res, next) => {
  // Log all API requests for debugging
  if (req.path.startsWith('/progress')) {
    console.log(`[SERVER] 🔍 API request: ${req.method} ${req.path} (from ${req.ip})`);
  }
  next();
}, apiRoutes);

// ============================================================================
// Static Frontend Serving
// ============================================================================

setupStaticServing(app);

// ============================================================================
// Error Handling
// ============================================================================

// Error handling middleware (must be last)
app.use(errorHandler);

// ============================================================================
// Server Startup
// ============================================================================

let server;

async function startServer() {
  try {
    server = app.listen(PORT, () => {
      logger.info({
        port: PORT,
        env: NODE_ENV,
        nodeVersion: process.version
      }, '✅ StoryCraft server started');
      
      logger.info({
        api: `http://localhost:${PORT}/api`,
        frontend: `http://localhost:${PORT}`,
        health: `http://localhost:${PORT}/api/health`
      }, '📡 Server endpoints');
    });
    
    server.on('error', (err) => {
      logger.fatal({ err, port: PORT }, '❌ Server startup error');
      if (err.code === 'EADDRINUSE') {
        logger.error({ port: PORT }, 'Port is already in use. Kill the process or change PORT.');
      }
      process.exit(1);
    });
  } catch (error) {
    logger.fatal({ err: error }, '❌ Failed to start server');
    process.exit(1);
  }
}

// ============================================================================
// Graceful Shutdown
// ============================================================================

const shutdownHandlers = new Set();
let isShuttingDown = false;

/**
 * Register a cleanup handler for graceful shutdown
 */
export function registerShutdownHandler(handler) {
  shutdownHandlers.add(handler);
}

/**
 * Graceful shutdown handler
 */
async function gracefulShutdown(signal) {
  if (isShuttingDown) {
    logger.warn('Shutdown already in progress, forcing exit');
    process.exit(1);
  }
  
  isShuttingDown = true;
  logger.info({ signal }, 'Starting graceful shutdown...');
  
  // Run all registered cleanup handlers
  const cleanupPromises = Array.from(shutdownHandlers).map(async (handler) => {
    try {
      await handler();
    } catch (error) {
      logger.error({ err: error }, 'Error in shutdown handler');
    }
  });
  
  await Promise.all(cleanupPromises);
  
  // Close server
  server.close((err) => {
    if (err) {
      logger.error({ err }, 'Error during server shutdown');
      process.exit(1);
    }
    
    logger.info('✅ Server closed successfully');
    logger.info('👋 Goodbye!');
    process.exit(0);
  });
  
  // Force shutdown after 10 seconds
  setTimeout(() => {
    logger.error('⚠️  Forcing shutdown after timeout');
    process.exit(1);
  }, 10000);
}

// Use process.once to avoid duplicate handlers
process.once('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.once('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.once('uncaughtException', (err) => {
  logger.fatal({ err }, '❌ Uncaught Exception');
  setTimeout(() => gracefulShutdown('uncaughtException'), 1000);
});

// Handle unhandled promise rejections
process.once('unhandledRejection', (reason, promise) => {
  logger.fatal({ err: reason, promise }, '❌ Unhandled Rejection');
  setTimeout(() => gracefulShutdown('unhandledRejection'), 1000);
});

// Validate SSE configuration before starting
validateSSEConfig(app);

// Start the server
startServer();

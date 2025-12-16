import express from 'express';
import { progressTracker } from '../services/progressTracker.js';

const router = express.Router();

// Constants
const KEEP_ALIVE_INTERVAL = 30000; // 30s
const CONNECTION_TIMEOUT = 5 * 60 * 1000; // 5min
const MAX_CLIENT_ID_LENGTH = 100;

/**
 * Test endpoint to verify route is working
 */
router.get('/test', (req, res) => {
  res.json({ 
    message: 'Progress route is working!', 
    timestamp: new Date().toISOString(),
    activeClients: progressTracker.getClientCount?.() || 'unknown'
  });
});

/**
 * OPTIONS preflight for SSE
 */
router.options('/:clientId', (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Cache-Control');
  res.status(200).end();
});

/**
 * SSE endpoint for progress updates
 * GET /api/progress/:clientId
 */
router.get('/:clientId', (req, res) => {
  const { clientId } = req.params;
  
  // Validate clientId
  if (!clientId || typeof clientId !== 'string' || clientId.length > MAX_CLIENT_ID_LENGTH) {
    console.warn(`[progress route] Invalid clientId: ${clientId}`);
    return res.status(400).json({ error: 'Invalid clientId' });
  }
  
  console.log(`[progress route] ⚡ SSE connection request for clientId: ${clientId}`);
  
  // Set headers for SSE (before registerClient which will flush them)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Headers', 'Cache-Control');
  res.setHeader('X-Accel-Buffering', 'no'); // Nginx compatibility
  
  // Register client (sets SSE headers internally and flushes)
  try {
    // Check if response is still writable before proceeding
    if (!res.writable) {
      console.warn(`[progress route] Response not writable for ${clientId}`);
      return res.status(500).json({ error: 'Response stream not available' });
    }
    
    progressTracker.registerClient(clientId, res);
    console.log(`[progress route] ✅ Client registered successfully`);
    
    // Send immediate connection confirmation (prevents race condition)
    // CRITICAL: Wrap writes in try-catch - if they fail, unregister client
    // NOTE: Cannot send JSON response after headers are flushed for SSE - just end the connection
    try {
      if (!res.writable || res.closed) {
        throw new Error('Response closed before write');
      }
      
      res.write('retry: 3000\n\n'); // Retry after 3s if disconnected
      res.write('event: connected\n');
      res.write(`data: ${JSON.stringify({ clientId, timestamp: Date.now() })}\n\n`);
      
      console.log(`[progress route] ✅ Connection confirmation sent for ${clientId}`);
    } catch (writeError) {
      // If write fails after registration, connection is broken - unregister and end
      console.error(`[progress route] ❌ Write failed after registration for ${clientId}:`, writeError);
      progressTracker.unregisterClient(clientId);
      // Cannot send JSON - headers already flushed for SSE. Just end the connection.
      try {
        if (res.writable && !res.closed) {
          res.end();
        }
      } catch (endError) {
        // Connection already closed
        console.log(`[progress route] Connection already closed for ${clientId}`);
      }
      return; // Exit early - connection is broken
    }
    
  } catch (error) {
    // Error during registration - headers not flushed yet, can send JSON
    console.error(`[progress route] ❌ Error registering client:`, error);
    // Only send JSON if headers haven't been flushed
    if (!res.headersSent) {
      return res.status(500).json({ error: 'Failed to establish SSE connection' });
    }
    // Headers already sent - just end the connection
    try {
      res.end();
    } catch (endError) {
      // Already closed
    }
    return;
  }
  
  // Track if cleanup has been called to prevent multiple cleanups
  let isCleanedUp = false;
  
  // Declare variables first (before cleanup function that references them)
  let keepAliveInterval;
  let connectionTimeout;
  
  const cleanup = () => {
    if (isCleanedUp) return; // Prevent multiple cleanups
    isCleanedUp = true;
    
    if (connectionTimeout) clearTimeout(connectionTimeout);
    if (keepAliveInterval) clearInterval(keepAliveInterval);
    progressTracker.unregisterClient(clientId);
  };
  
  // Keep-alive ping
  keepAliveInterval = setInterval(() => {
    if (!res.writable || res.closed) {
      console.log(`[progress route] Connection closed, stopping keep-alive for ${clientId}`);
      cleanup();
      return;
    }
    
    try {
      res.write(': ping\n\n');
    } catch (error) {
      console.error(`[progress route] Keep-alive error for ${clientId}:`, error);
      cleanup();
    }
  }, KEEP_ALIVE_INTERVAL);
  
  // Connection timeout (prevent zombie connections)
  connectionTimeout = setTimeout(() => {
    console.warn(`[progress route] Connection timeout for ${clientId}`);
    cleanup();
    // Only end if connection is still writable
    if (res.writable && !res.closed) {
      try {
        res.end();
      } catch (error) {
        // Connection already closed
        console.log(`[progress route] Connection already closed for ${clientId}`);
      }
    }
  }, CONNECTION_TIMEOUT);

  // Cleanup on close
  res.on('close', () => {
    console.log(`[progress route] Client ${clientId} disconnected`);
    cleanup();
  });
  
  // Cleanup on error
  res.on('error', (error) => {
    console.error(`[progress route] Error for client ${clientId}:`, error);
    cleanup();
  });
});

export default router;


/**
 * Progress Tracker for File Generation
 * Tracks and broadcasts progress updates during file generation
 */

class ProgressTracker {
  constructor() {
    this.clients = new Map(); // Map of clientId -> response object
  }

  /**
   * Register a client for progress updates
   * @param {string} clientId - Unique client identifier
   * @param {Object} response - Express response object for SSE
   */
  registerClient(clientId, response) {
    console.log(`[ProgressTracker] Registering client: ${clientId}`);
    // Set up SSE-specific headers (must be set before any writes)
    // Note: CORS headers should be set by the route handler before calling this
    response.setHeader('Content-Type', 'text/event-stream');
    response.setHeader('Cache-Control', 'no-cache, no-transform');
    response.setHeader('Connection', 'keep-alive');
    // X-Accel-Buffering and Access-Control headers are set by route handler

    // Flush headers immediately to establish connection
    response.flushHeaders();
    
    this.clients.set(clientId, response);
    console.log(`[ProgressTracker] Client registered. Total clients: ${this.clients.size}`);

    // Note: Connection confirmation is sent by the route handler
    // to prevent race conditions and ensure immediate delivery

    // Handle client disconnect
    response.on('close', () => {
      this.unregisterClient(clientId);
    });
  }

  /**
   * Unregister a client
   * @param {string} clientId - Client identifier
   */
  unregisterClient(clientId) {
    const response = this.clients.get(clientId);
    if (response) {
      try {
        response.end();
      } catch (error) {
        // Client already disconnected
      }
      this.clients.delete(clientId);
    }
  }

  /**
   * Send progress update to a client
   * @param {string} clientId - Client identifier
   * @param {Object} data - Progress data
   */
  send(clientId, data) {
    const response = this.clients.get(clientId);
    
    if (response) {
      try {
        const message = `data: ${JSON.stringify(data)}\n\n`;
        response.write(message);
        console.log(`[ProgressTracker] Sent ${data.type} to ${clientId}:`, data.progress !== undefined ? `${data.progress}%` : data.type);
      } catch (error) {
        console.error(`[ProgressTracker] Error sending progress to ${clientId}:`, error);
        this.unregisterClient(clientId);
      }
    } else {
      console.warn(`[ProgressTracker] No SSE connection for clientId: ${clientId} (${this.clients.size} clients registered)`);
    }
  }

  /**
   * Broadcast progress update to all clients
   * @param {Object} data - Progress data
   */
  broadcast(data) {
    for (const clientId of this.clients.keys()) {
      this.send(clientId, data);
    }
  }

  /**
   * Send file generation progress
   * @param {string} clientId - Client identifier
   * @param {string} fileType - Type of file being generated
   * @param {number} current - Current file number
   * @param {number} total - Total number of files
   * @param {string} status - Status message
   */
  sendFileProgress(clientId, fileType, current, total, status = 'Generating...') {
    const progress = Math.round((current / total) * 100);
    
    this.send(clientId, {
      type: 'file_progress',
      fileType,
      current,
      total,
      progress,
      status,
      timestamp: Date.now()
    });
  }

  /**
   * Send scene generation progress (for chunked content)
   * @param {string} clientId - Client identifier
   * @param {string} fileType - Type of file being generated
   * @param {number} sceneCurrent - Current scene number
   * @param {number} sceneTotal - Total number of scenes
   * @param {string} status - Status message
   */
  sendSceneProgress(clientId, fileType, sceneCurrent, sceneTotal, status = 'Generating scene...') {
    this.send(clientId, {
      type: 'scene_progress',
      fileType,
      sceneCurrent,
      sceneTotal,
      progress: Math.round((sceneCurrent / sceneTotal) * 100),
      status,
      timestamp: Date.now()
    });
  }

  /**
   * Send completion message
   * @param {string} clientId - Client identifier
   * @param {Object} result - Final result
   */
  sendComplete(clientId, result) {
    this.send(clientId, {
      type: 'complete',
      result,
      timestamp: Date.now()
    });
    this.unregisterClient(clientId);
  }

  /**
   * Send error message
   * @param {string} clientId - Client identifier
   * @param {string} error - Error message
   */
  sendError(clientId, error) {
    this.send(clientId, {
      type: 'error',
      error: error.message || error,
      timestamp: Date.now()
    });
    this.unregisterClient(clientId);
  }

  /**
   * Check if client is registered
   * @param {string} clientId - Client identifier
   * @returns {boolean}
   */
  hasClient(clientId) {
    return this.clients.has(clientId);
  }

  /**
   * Get the number of active clients
   * @returns {number}
   */
  getClientCount() {
    return this.clients.size;
  }
}

// Singleton instance
export const progressTracker = new ProgressTracker();


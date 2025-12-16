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
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'progressTracker.js:16',message:'registerClient entry',data:{clientId,existingClients:this.clients.size},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    
    // Set up SSE headers
    response.setHeader('Content-Type', 'text/event-stream');
    response.setHeader('Cache-Control', 'no-cache');
    response.setHeader('Connection', 'keep-alive');
    response.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering

    this.clients.set(clientId, response);

    // Send initial connection message
    this.send(clientId, {
      type: 'connected',
      message: 'Progress tracking started'
    });

    // Handle client disconnect
    response.on('close', () => {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'progressTracker.js:33',message:'Client disconnected',data:{clientId},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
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
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'progressTracker.js:58',message:'send called',data:{clientId,hasResponse:!!response,dataType:data.type},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    
    if (response) {
      try {
        const message = `data: ${JSON.stringify(data)}\n\n`;
        response.write(message);
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'progressTracker.js:63',message:'Message written successfully',data:{clientId,dataType:data.type},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
        // #endregion
      } catch (error) {
        // #region agent log
        fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'progressTracker.js:65',message:'Error writing message',data:{clientId,error:error.message,errorType:error.constructor.name},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
        // #endregion
        console.error(`Error sending progress to ${clientId}:`, error);
        this.unregisterClient(clientId);
      }
    } else {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'progressTracker.js:69',message:'No response object found for client',data:{clientId,activeClients:this.clients.size},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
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
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'progressTracker.js:89',message:'sendFileProgress called',data:{clientId,fileType,current,total,hasClient:this.hasClient(clientId)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    
    this.send(clientId, {
      type: 'file_progress',
      fileType,
      current,
      total,
      progress: Math.round((current / total) * 100),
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
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/b4fbc04d-5488-4785-a8c6-0e70fbb66388',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'progressTracker.js:126',message:'sendComplete called',data:{clientId,hasClient:this.hasClient(clientId),resultFilesCount:result?.files?Object.keys(result.files).length:0},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
    // #endregion
    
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
}

// Singleton instance
export const progressTracker = new ProgressTracker();


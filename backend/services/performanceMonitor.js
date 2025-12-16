/**
 * Performance Monitoring Service
 * 
 * Tracks metrics for template engine operations:
 * - API call durations
 * - Token usage
 * - Cache hit rates
 * - Error rates
 * - Chunk processing times
 */

class PerformanceMonitor {
  constructor() {
    this.metrics = {
      apiCalls: {
        total: 0,
        successful: 0,
        failed: 0,
        durations: [],
        tokenUsage: []
      },
      cache: {
        hits: 0,
        misses: 0
      },
      chunking: {
        totalChunks: 0,
        averageChunkTime: 0,
        chunkTimes: []
      },
      fileGeneration: {
        fileTimes: {},
        totalFiles: 0
      },
      errors: {
        byType: {},
        total: 0
      }
    };
    
    this.startTimes = new Map();
  }

  /**
   * Start timing an operation
   * @param {string} operationId - Unique identifier for the operation
   * @param {Object} metadata - Additional metadata
   */
  startOperation(operationId, metadata = {}) {
    this.startTimes.set(operationId, {
      startTime: Date.now(),
      metadata
    });
  }

  /**
   * End timing an operation and record metrics
   * @param {string} operationId - Unique identifier for the operation
   * @param {Object} result - Result data (success, error, etc.)
   */
  endOperation(operationId, result = {}) {
    const startData = this.startTimes.get(operationId);
    if (!startData) {
      return null;
    }

    const duration = Date.now() - startData.startTime;
    this.startTimes.delete(operationId);

    return {
      duration,
      metadata: startData.metadata,
      result
    };
  }

  /**
   * Record an API call
   * @param {string} fileType - Type of file being generated
   * @param {number} duration - Duration in milliseconds
   * @param {boolean} success - Whether the call succeeded
   * @param {number} tokensUsed - Number of tokens used (optional)
   * @param {Error} error - Error object if failed (optional)
   */
  recordApiCall(fileType, duration, success, tokensUsed = null, error = null) {
    this.metrics.apiCalls.total++;
    
    if (success) {
      this.metrics.apiCalls.successful++;
    } else {
      this.metrics.apiCalls.failed++;
      if (error) {
        const errorType = error.constructor.name || 'Unknown';
        this.metrics.errors.byType[errorType] = (this.metrics.errors.byType[errorType] || 0) + 1;
        this.metrics.errors.total++;
      }
    }

    this.metrics.apiCalls.durations.push({
      fileType,
      duration,
      timestamp: Date.now()
    });

    if (tokensUsed !== null) {
      this.metrics.apiCalls.tokenUsage.push({
        fileType,
        tokens: tokensUsed,
        timestamp: Date.now()
      });
    }
  }

  /**
   * Record a cache hit or miss
   * @param {boolean} isHit - Whether it was a cache hit
   */
  recordCache(isHit) {
    if (isHit) {
      this.metrics.cache.hits++;
    } else {
      this.metrics.cache.misses++;
    }
  }

  /**
   * Record chunk processing
   * @param {number} chunkCount - Number of chunks processed
   * @param {number} totalDuration - Total duration in milliseconds
   */
  recordChunking(chunkCount, totalDuration) {
    this.metrics.chunking.totalChunks += chunkCount;
    const avgChunkTime = totalDuration / chunkCount;
    this.metrics.chunking.chunkTimes.push({
      chunkCount,
      totalDuration,
      averageChunkTime: avgChunkTime,
      timestamp: Date.now()
    });
    
    // Update rolling average
    const allTimes = this.metrics.chunking.chunkTimes;
    const recentTimes = allTimes.slice(-10); // Last 10 chunk operations
    this.metrics.chunking.averageChunkTime = 
      recentTimes.reduce((sum, t) => sum + t.averageChunkTime, 0) / recentTimes.length;
  }

  /**
   * Record file generation time
   * @param {string} fileType - Type of file
   * @param {number} duration - Duration in milliseconds
   */
  recordFileGeneration(fileType, duration) {
    if (!this.metrics.fileGeneration.fileTimes[fileType]) {
      this.metrics.fileGeneration.fileTimes[fileType] = [];
    }
    
    this.metrics.fileGeneration.fileTimes[fileType].push({
      duration,
      timestamp: Date.now()
    });
    
    this.metrics.fileGeneration.totalFiles++;
  }

  /**
   * Get current metrics summary
   * @returns {Object} Summary of all metrics
   */
  getMetrics() {
    const apiDurations = this.metrics.apiCalls.durations;
    const avgApiDuration = apiDurations.length > 0
      ? apiDurations.reduce((sum, d) => sum + d.duration, 0) / apiDurations.length
      : 0;

    const recentApiDurations = apiDurations.slice(-10);
    const avgRecentApiDuration = recentApiDurations.length > 0
      ? recentApiDurations.reduce((sum, d) => sum + d.duration, 0) / recentApiDurations.length
      : 0;

    const cacheHitRate = (this.metrics.cache.hits + this.metrics.cache.misses) > 0
      ? (this.metrics.cache.hits / (this.metrics.cache.hits + this.metrics.cache.misses)) * 100
      : 0;

    const apiSuccessRate = this.metrics.apiCalls.total > 0
      ? (this.metrics.apiCalls.successful / this.metrics.apiCalls.total) * 100
      : 0;

    const totalTokens = this.metrics.apiCalls.tokenUsage.reduce(
      (sum, usage) => sum + usage.tokens, 0
    );

    const fileTypeAverages = {};
    for (const [fileType, times] of Object.entries(this.metrics.fileGeneration.fileTimes)) {
      if (times.length > 0) {
        fileTypeAverages[fileType] = {
          average: times.reduce((sum, t) => sum + t.duration, 0) / times.length,
          count: times.length
        };
      }
    }

    return {
      summary: {
        totalApiCalls: this.metrics.apiCalls.total,
        successfulApiCalls: this.metrics.apiCalls.successful,
        failedApiCalls: this.metrics.apiCalls.failed,
        apiSuccessRate: Math.round(apiSuccessRate * 100) / 100,
        averageApiDuration: Math.round(avgApiDuration),
        averageRecentApiDuration: Math.round(avgRecentApiDuration),
        totalTokensUsed: totalTokens,
        cacheHitRate: Math.round(cacheHitRate * 100) / 100,
        cacheHits: this.metrics.cache.hits,
        cacheMisses: this.metrics.cache.misses,
        totalChunksProcessed: this.metrics.chunking.totalChunks,
        averageChunkTime: Math.round(this.metrics.chunking.averageChunkTime),
        totalFilesGenerated: this.metrics.fileGeneration.totalFiles,
        totalErrors: this.metrics.errors.total
      },
      fileTypeAverages,
      errorBreakdown: this.metrics.errors.byType,
      detailed: this.metrics
    };
  }

  /**
   * Reset all metrics
   */
  reset() {
    this.metrics = {
      apiCalls: {
        total: 0,
        successful: 0,
        failed: 0,
        durations: [],
        tokenUsage: []
      },
      cache: {
        hits: 0,
        misses: 0
      },
      chunking: {
        totalChunks: 0,
        averageChunkTime: 0,
        chunkTimes: []
      },
      fileGeneration: {
        fileTimes: {},
        totalFiles: 0
      },
      errors: {
        byType: {},
        total: 0
      }
    };
    this.startTimes.clear();
  }

  /**
   * Get metrics for a specific file type
   * @param {string} fileType - File type to get metrics for
   * @returns {Object} Metrics for that file type
   */
  getFileTypeMetrics(fileType) {
    const apiCalls = this.metrics.apiCalls.durations.filter(d => d.fileType === fileType);
    const fileTimes = this.metrics.fileGeneration.fileTimes[fileType] || [];
    
    return {
      apiCalls: {
        count: apiCalls.length,
        averageDuration: apiCalls.length > 0
          ? Math.round(apiCalls.reduce((sum, d) => sum + d.duration, 0) / apiCalls.length)
          : 0,
        totalDuration: apiCalls.reduce((sum, d) => sum + d.duration, 0)
      },
      fileGeneration: {
        count: fileTimes.length,
        averageDuration: fileTimes.length > 0
          ? Math.round(fileTimes.reduce((sum, t) => sum + t.duration, 0) / fileTimes.length)
          : 0
      }
    };
  }
}

// Singleton instance
export const performanceMonitor = new PerformanceMonitor();


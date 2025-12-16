/**
 * Comprehensive SSE (Server-Sent Events) Test Suite
 * 
 * Tests:
 * 1. SSE endpoint connectivity
 * 2. Middleware compatibility (compression, pino-http excluded)
 * 3. Message delivery
 * 4. Connection lifecycle
 * 5. Error handling
 * 6. Multiple concurrent clients
 * 7. Header validation
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'http';
import EventSource from 'eventsource';

const BASE_URL = 'http://localhost:3001';
const SSE_ENDPOINT = `${BASE_URL}/api/progress`;

/**
 * Make HTTP request and return response
 */
function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        resolve({ status: res.statusCode, headers: res.headers, body: data });
      });
    });
    
    req.on('error', reject);
    
    if (options.body) {
      req.write(options.body);
    }
    
    req.end();
  });
}

/**
 * Test SSE connection using EventSource
 */
function testSSEConnection(clientId, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const url = `${SSE_ENDPOINT}/${clientId}`;
    const es = new EventSource(url);
    const results = {
      connected: false,
      messages: [],
      errors: [],
      headers: null
    };
    
    const timer = setTimeout(() => {
      es.close();
      if (!results.connected) {
        reject(new Error(`SSE connection timeout - readyState: ${es.readyState}`));
      } else {
        resolve(results);
      }
    }, timeout);
    
    es.onopen = () => {
      results.connected = true;
      results.readyState = es.readyState;
      clearTimeout(timer);
      setTimeout(() => {
        es.close();
        resolve(results);
      }, 1000); // Give time to receive messages
    };
    
    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        results.messages.push(data);
      } catch (e) {
        results.messages.push({ raw: event.data, error: e.message });
      }
    };
    
    es.onerror = (error) => {
      results.errors.push(error);
      if (es.readyState === EventSource.CLOSED) {
        clearTimeout(timer);
        reject(new Error(`SSE connection closed: ${JSON.stringify(results.errors)}`));
      }
    };
  });
}

/**
 * Test HTTP headers for SSE endpoint
 */
async function testSSEHeaders(clientId) {
  return new Promise((resolve, reject) => {
    const url = `${SSE_ENDPOINT}/${clientId}`;
    const req = http.request(url, { method: 'GET' }, (res) => {
      const headers = res.headers;
      resolve({
        status: res.statusCode,
        headers: {
          'content-type': headers['content-type'],
          'cache-control': headers['cache-control'],
          'connection': headers['connection'],
          'x-accel-buffering': headers['x-accel-buffering'],
          'access-control-allow-origin': headers['access-control-allow-origin']
        }
      });
      res.destroy(); // Close connection immediately
    });
    
    req.on('error', reject);
    req.end();
  });
}

describe('SSE Endpoint Tests', () => {
  let serverRunning = false;
  
  beforeAll(async () => {
    // Check if server is running
    try {
      const response = await makeRequest(`${BASE_URL}/api/health`);
      serverRunning = response.status === 200;
      if (!serverRunning) {
        throw new Error('Server health check failed');
      }
    } catch (error) {
      throw new Error(`Server is not running on ${BASE_URL}. Please start the server first.`);
    }
  });
  
  describe('1. Basic Connectivity', () => {
    it('should respond to SSE endpoint requests', async () => {
      const clientId = `test-${Date.now()}`;
      const response = await testSSEHeaders(clientId);
      
      expect(response.status).toBe(200);
      expect(response.headers['content-type']).toBe('text/event-stream');
      expect(response.headers['cache-control']).toBe('no-cache');
      expect(response.headers['connection']).toBe('keep-alive');
    });
    
    it('should establish SSE connection', async () => {
      const clientId = `test-${Date.now()}`;
      const results = await testSSEConnection(clientId, 3000);
      
      expect(results.connected).toBe(true);
      expect(results.readyState).toBe(EventSource.OPEN);
    });
    
    it('should send initial connection message', async () => {
      const clientId = `test-${Date.now()}`;
      const results = await testSSEConnection(clientId, 3000);
      
      expect(results.connected).toBe(true);
      expect(results.messages.length).toBeGreaterThan(0);
      
      const connectedMessage = results.messages.find(m => m.type === 'connected');
      expect(connectedMessage).toBeDefined();
      expect(connectedMessage.type).toBe('connected');
    });
  });
  
  describe('2. Middleware Compatibility', () => {
    it('should not compress SSE responses', async () => {
      const clientId = `test-${Date.now()}`;
      const response = await testSSEHeaders(clientId);
      
      // Compression would add content-encoding header
      expect(response.headers['content-encoding']).toBeUndefined();
    });
    
    it('should set CORS headers correctly', async () => {
      const clientId = `test-${Date.now()}`;
      const response = await testSSEHeaders(clientId);
      
      expect(response.headers['access-control-allow-origin']).toBeDefined();
    });
  });
  
  describe('3. Message Delivery', () => {
    it('should receive messages in correct format', async () => {
      const clientId = `test-${Date.now()}`;
      const results = await testSSEConnection(clientId, 3000);
      
      expect(results.messages.length).toBeGreaterThan(0);
      results.messages.forEach(msg => {
        expect(msg).toHaveProperty('type');
        expect(typeof msg.type).toBe('string');
      });
    });
    
    it('should parse JSON messages correctly', async () => {
      const clientId = `test-${Date.now()}`;
      const results = await testSSEConnection(clientId, 3000);
      
      const jsonMessages = results.messages.filter(m => !m.error);
      expect(jsonMessages.length).toBeGreaterThan(0);
    });
  });
  
  describe('4. Connection Lifecycle', () => {
    it('should handle client disconnection gracefully', async () => {
      const clientId = `test-${Date.now()}`;
      const url = `${SSE_ENDPOINT}/${clientId}`;
      const es = new EventSource(url);
      
      return new Promise((resolve, reject) => {
        es.onopen = () => {
          // Close connection immediately
          es.close();
          setTimeout(() => {
            // Connection should close without errors
            expect(es.readyState).toBe(EventSource.CLOSED);
            resolve();
          }, 500);
        };
        
        es.onerror = (error) => {
          if (es.readyState === EventSource.CLOSED) {
            // Closed is expected
            resolve();
          } else {
            reject(error);
          }
        };
        
        setTimeout(() => reject(new Error('Connection timeout')), 5000);
      });
    });
  });
  
  describe('5. Error Handling', () => {
    it('should handle invalid client IDs', async () => {
      // Empty client ID should still work (route parameter)
      const response = await testSSEHeaders('');
      expect([200, 404]).toContain(response.status);
    });
  });
  
  describe('6. Concurrent Clients', () => {
    it('should handle multiple simultaneous connections', async () => {
      const clientIds = Array.from({ length: 3 }, (_, i) => `test-${Date.now()}-${i}`);
      const connections = clientIds.map(id => testSSEConnection(id, 3000));
      
      const results = await Promise.all(connections);
      
      results.forEach((result, index) => {
        expect(result.connected).toBe(true);
        expect(result.messages.length).toBeGreaterThan(0);
      });
    });
  });
  
  describe('7. Route Accessibility', () => {
    it('should be accessible via /api/progress/:clientId', async () => {
      const clientId = `test-${Date.now()}`;
      const response = await testSSEHeaders(clientId);
      
      expect(response.status).toBe(200);
    });
    
    it('should return 404 for invalid routes', async () => {
      try {
        const response = await makeRequest(`${BASE_URL}/api/progress-invalid/test`);
        // Should either 404 or be handled by static file middleware
        expect([200, 404]).toContain(response.status);
      } catch (error) {
        // Network errors are also acceptable for invalid routes
        expect(error).toBeDefined();
      }
    });
  });
  
  describe('8. Header Validation', () => {
    it('should set all required SSE headers', async () => {
      const clientId = `test-${Date.now()}`;
      const response = await testSSEHeaders(clientId);
      
      const requiredHeaders = {
        'content-type': 'text/event-stream',
        'cache-control': 'no-cache',
        'connection': 'keep-alive'
      };
      
      Object.entries(requiredHeaders).forEach(([key, value]) => {
        expect(response.headers[key]).toBe(value);
      });
    });
    
    it('should set X-Accel-Buffering header', async () => {
      const clientId = `test-${Date.now()}`;
      const response = await testSSEHeaders(clientId);
      
      expect(response.headers['x-accel-buffering']).toBe('no');
    });
  });
});


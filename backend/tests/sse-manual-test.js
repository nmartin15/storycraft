/**
 * Manual SSE Test Script
 * Run this to test SSE functionality without test framework
 * 
 * Usage: node tests/sse-manual-test.js
 */

import http from 'http';
import EventSource from 'eventsource';

const BASE_URL = 'http://localhost:3001';
const SSE_ENDPOINT = `${BASE_URL}/api/progress`;

function testSSEConnection(clientId) {
  return new Promise((resolve, reject) => {
    const url = `${SSE_ENDPOINT}/${clientId}`;
    console.log(`\n🔌 Testing SSE connection: ${url}`);
    
    const es = new EventSource(url);
    const results = {
      connected: false,
      messages: [],
      errors: [],
      startTime: Date.now()
    };
    
    const timeout = setTimeout(() => {
      es.close();
      const duration = Date.now() - results.startTime;
      console.log(`\n⏱️  Test completed in ${duration}ms`);
      console.log(`   Connected: ${results.connected}`);
      console.log(`   Messages received: ${results.messages.length}`);
      console.log(`   Errors: ${results.errors.length}`);
      
      if (results.messages.length > 0) {
        console.log(`\n📨 Messages:`);
        results.messages.forEach((msg, i) => {
          console.log(`   ${i + 1}. ${JSON.stringify(msg, null, 2)}`);
        });
      }
      
      if (results.connected) {
        resolve(results);
      } else {
        reject(new Error('Connection failed to establish'));
      }
    }, 5000);
    
    es.onopen = () => {
      results.connected = true;
      console.log(`✅ Connection opened! ReadyState: ${es.readyState}`);
      clearTimeout(timeout);
      setTimeout(() => {
        es.close();
        resolve(results);
      }, 2000);
    };
    
    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        results.messages.push(data);
        console.log(`📨 Message received: ${data.type}`);
      } catch (e) {
        results.messages.push({ raw: event.data, error: e.message });
        console.log(`⚠️  Failed to parse message: ${event.data}`);
      }
    };
    
    es.onerror = (error) => {
      results.errors.push(error);
      console.log(`❌ Error: ${error.type || 'unknown'}, ReadyState: ${es.readyState}`);
      
      if (es.readyState === EventSource.CLOSED) {
        clearTimeout(timeout);
        reject(new Error('Connection closed unexpectedly'));
      }
    };
  });
}

async function testHeaders(clientId) {
  return new Promise((resolve, reject) => {
    const url = `${SSE_ENDPOINT}/${clientId}`;
    console.log(`\n🔍 Testing headers: ${url}`);
    
    const req = http.request(url, { method: 'GET' }, (res) => {
      const headers = res.headers;
      const result = {
        status: res.statusCode,
        headers: {
          'content-type': headers['content-type'],
          'cache-control': headers['cache-control'],
          'connection': headers['connection'],
          'x-accel-buffering': headers['x-accel-buffering'],
          'access-control-allow-origin': headers['access-control-allow-origin'],
          'content-encoding': headers['content-encoding'] // Should be undefined
        }
      };
      
      console.log(`\n📋 Response Headers:`);
      console.log(`   Status: ${result.status}`);
      Object.entries(result.headers).forEach(([key, value]) => {
        if (value) {
          console.log(`   ${key}: ${value}`);
        }
      });
      
      res.destroy();
      resolve(result);
    });
    
    req.on('error', reject);
    req.end();
  });
}

async function checkServerHealth() {
  return new Promise((resolve, reject) => {
    const req = http.request(`${BASE_URL}/api/health`, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode === 200) {
          resolve(true);
        } else {
          reject(new Error(`Health check failed: ${res.statusCode}`));
        }
      });
    });
    
    req.on('error', () => {
      reject(new Error('Server is not running'));
    });
    
    req.end();
  });
}

async function runTests() {
  console.log('🧪 SSE Manual Test Suite');
  console.log('='.repeat(50));
  
  // Check server health
  try {
    await checkServerHealth();
    console.log('✅ Server is running');
  } catch (error) {
    console.error(`❌ ${error.message}`);
    console.error('   Please start the server:');
    console.error('     PowerShell: cd backend; npm run dev');
    console.error('     Unix/Mac: cd backend && npm run dev');
    process.exit(1);
  }
  
  const clientId = `manual-test-${Date.now()}`;
  
  // Test 1: Headers
  try {
    const headerResult = await testHeaders(clientId);
    
    // Validate headers
    const issues = [];
    if (headerResult.headers['content-type'] !== 'text/event-stream') {
      issues.push('Missing or incorrect Content-Type header');
    }
    if (headerResult.headers['cache-control'] !== 'no-cache') {
      issues.push('Missing or incorrect Cache-Control header');
    }
    if (headerResult.headers['connection'] !== 'keep-alive') {
      issues.push('Missing or incorrect Connection header');
    }
    if (headerResult.headers['content-encoding']) {
      issues.push('Response is compressed (should not be for SSE)');
    }
    
    if (issues.length > 0) {
      console.log('\n⚠️  Header Issues:');
      issues.forEach(issue => console.log(`   - ${issue}`));
    } else {
      console.log('\n✅ All headers are correct');
    }
  } catch (error) {
    console.error(`\n❌ Header test failed: ${error.message}`);
  }
  
  // Test 2: Connection
  try {
    await testSSEConnection(clientId);
    console.log('\n✅ SSE connection test passed');
  } catch (error) {
    console.error(`\n❌ SSE connection test failed: ${error.message}`);
    process.exit(1);
  }
  
  console.log('\n' + '='.repeat(50));
  console.log('✅ All tests completed');
}

runTests().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});


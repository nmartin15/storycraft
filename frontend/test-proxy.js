/**
 * Test script to verify Vite proxy configuration
 * 
 * This script tests:
 * 1. Health check endpoint through proxy
 * 2. API endpoints are accessible
 * 3. CORS headers are correct
 * 4. Error handling works properly
 * 
 * Usage:
 * 1. Start backend: cd backend && npm start
 * 2. Start frontend dev server: cd frontend && npm run dev
 * 3. Run this test: node test-proxy.js
 */

import http from 'http';
import { URL } from 'url';

const BASE_URL = 'http://localhost:3000'; // Frontend dev server with proxy
const BACKEND_URL = 'http://localhost:3001'; // Direct backend access

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function makeRequest(url, options = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const method = options.method || 'GET';
    const headers = options.headers || {};
    
    if (options.body && typeof options.body === 'string') {
      headers['Content-Length'] = Buffer.byteLength(options.body);
    }
    
    const req = http.request(urlObj, { method, headers }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const response = {
          status: res.statusCode,
          statusText: res.statusMessage,
          ok: res.statusCode >= 200 && res.statusCode < 300,
          headers: res.headers,
          json: async () => {
            try {
              return JSON.parse(data);
            } catch (e) {
              throw new Error(`Failed to parse JSON: ${e.message}`);
            }
          },
          text: async () => data
        };
        resolve(response);
      });
    });
    
    req.on('error', reject);
    if (options.body) {
      req.write(options.body);
    }
    req.end();
  });
}

async function testEndpoint(name, url, options = {}) {
  try {
    log(`\nTesting: ${name}`, 'blue');
    log(`  URL: ${url}`, 'blue');
    
    const response = await makeRequest(url, options);
    const status = response.status;
    const headers = response.headers;
    
    log(`  Status: ${status}`, status >= 200 && status < 300 ? 'green' : 'red');
    
    // Check CORS headers
    if (headers['access-control-allow-origin']) {
      log(`  CORS: ✓ (${headers['access-control-allow-origin']})`, 'green');
    } else {
      log(`  CORS: ✗ (missing)`, 'yellow');
    }
    
    let data;
    const contentType = headers['content-type'] || '';
    if (contentType.includes('application/json')) {
      data = await response.json();
      log(`  Response: ${JSON.stringify(data).substring(0, 100)}...`, 'blue');
    } else {
      data = await response.text();
      log(`  Response: ${data.substring(0, 100)}...`, 'blue');
    }
    
    return { success: response.ok, status, data, headers };
  } catch (error) {
    log(`  Error: ${error.message}`, 'red');
    return { success: false, error: error.message };
  }
}

async function runTests() {
  log('='.repeat(60), 'blue');
  log('Vite Proxy Configuration Test', 'blue');
  log('='.repeat(60), 'blue');
  log('\nMake sure both servers are running:', 'yellow');
  log('  - Backend: cd backend && npm start (port 3001)', 'yellow');
  log('  - Frontend: cd frontend && npm run dev (port 3000)', 'yellow');
  log('\n' + '='.repeat(60), 'blue');
  
  const results = {
    passed: 0,
    failed: 0,
    warnings: 0
  };
  
  // Test 1: Health check through proxy
  log('\n[TEST 1] Health Check Endpoint (via proxy)', 'blue');
  const healthProxy = await testEndpoint(
    'GET /api/health (via proxy)',
    `${BASE_URL}/api/health`
  );
  if (healthProxy.success) {
    results.passed++;
  } else {
    results.failed++;
  }
  
  // Test 2: Health check directly (for comparison)
  log('\n[TEST 2] Health Check Endpoint (direct)', 'blue');
  const healthDirect = await testEndpoint(
    'GET /api/health (direct)',
    `${BACKEND_URL}/api/health`
  );
  if (healthDirect.success) {
    results.passed++;
  } else {
    results.failed++;
  }
  
  // Test 3: List files endpoint through proxy
  log('\n[TEST 3] List Files Endpoint (via proxy)', 'blue');
  const listFiles = await testEndpoint(
    'GET /api/files (via proxy)',
    `${BASE_URL}/api/files`
  );
  if (listFiles.success) {
    results.passed++;
  } else {
    results.failed++;
  }
  
  // Test 4: Test POST endpoint (save file) through proxy
  log('\n[TEST 4] Save File Endpoint (via proxy)', 'blue');
  const saveFile = await testEndpoint(
    'POST /api/files/save (via proxy)',
    `${BASE_URL}/api/files/save`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        filename: 'idea.md',
        content: '# Test File\n\nThis is a test file created by the proxy test script.'
      })
    }
  );
  if (saveFile.success) {
    results.passed++;
  } else {
    results.failed++;
  }
  
  // Test 5: Test error handling (invalid endpoint)
  log('\n[TEST 5] Error Handling (invalid endpoint)', 'blue');
  const invalidEndpoint = await testEndpoint(
    'GET /api/nonexistent (via proxy)',
    `${BASE_URL}/api/nonexistent`
  );
  // This should fail (404), which is expected
  if (!invalidEndpoint.success && invalidEndpoint.status === 404) {
    log('  ✓ Correctly returns 404 for invalid endpoint', 'green');
    results.passed++;
  } else {
    log('  ✗ Unexpected response for invalid endpoint', 'red');
    results.failed++;
  }
  
  // Test 6: Test CORS preflight (OPTIONS request)
  log('\n[TEST 6] CORS Preflight (OPTIONS request)', 'blue');
  try {
    const corsResponse = await makeRequest(`${BASE_URL}/api/health`, {
      method: 'OPTIONS',
      headers: {
        'Origin': 'http://localhost:3000',
        'Access-Control-Request-Method': 'GET'
      }
    });
    const corsHeaders = corsResponse.headers;
    if (corsHeaders['access-control-allow-origin']) {
      log('  ✓ CORS preflight headers present', 'green');
      results.passed++;
    } else {
      log('  ⚠ CORS preflight headers missing (may not be needed for same-origin)', 'yellow');
      results.warnings++;
    }
  } catch (error) {
    log(`  ⚠ CORS preflight test failed: ${error.message}`, 'yellow');
    results.warnings++;
  }
  
  // Test 7: Verify proxy rewrites path correctly
  log('\n[TEST 7] Proxy Path Rewriting', 'blue');
  if (healthProxy.success && healthDirect.success) {
    // Compare responses to ensure proxy is working
    const proxyData = JSON.stringify(healthProxy.data);
    const directData = JSON.stringify(healthDirect.data);
    if (proxyData === directData) {
      log('  ✓ Proxy correctly forwards requests to backend', 'green');
      results.passed++;
    } else {
      log('  ✗ Proxy response differs from direct backend response', 'red');
      results.failed++;
    }
  } else {
    log('  ⚠ Cannot compare - one or both health checks failed', 'yellow');
    results.warnings++;
  }
  
  // Test 8: Test non-API routes (should not be proxied)
  log('\n[TEST 8] Non-API Routes (should not be proxied)', 'blue');
  try {
    const nonApi = await makeRequest(`${BASE_URL}/`);
    const status = nonApi.status;
    if (status === 200) {
      log('  ✓ Frontend serves non-API routes correctly', 'green');
      results.passed++;
    } else if (status === 404) {
      log('  ⚠ Frontend route returns 404 (may be expected in dev mode)', 'yellow');
      results.warnings++;
    } else {
      log(`  ⚠ Unexpected status: ${status}`, 'yellow');
      results.warnings++;
    }
  } catch (error) {
    log(`  ⚠ Error testing non-API route: ${error.message}`, 'yellow');
    results.warnings++;
  }
  
  // Summary
  log('\n' + '='.repeat(60), 'blue');
  log('Test Summary', 'blue');
  log('='.repeat(60), 'blue');
  log(`Passed: ${results.passed}`, 'green');
  log(`Failed: ${results.failed}`, results.failed > 0 ? 'red' : 'green');
  log(`Warnings: ${results.warnings}`, results.warnings > 0 ? 'yellow' : 'green');
  
  if (results.failed === 0) {
    log('\n✓ All critical tests passed!', 'green');
    log('Your Vite proxy configuration is working correctly.', 'green');
  } else {
    log('\n✗ Some tests failed. Please check the errors above.', 'red');
    log('Make sure both servers are running and the proxy is configured correctly.', 'yellow');
  }
  
  process.exit(results.failed > 0 ? 1 : 0);
}

// Run tests
runTests().catch(error => {
  log(`\nFatal error: ${error.message}`, 'red');
  log(error.stack, 'red');
  process.exit(1);
});

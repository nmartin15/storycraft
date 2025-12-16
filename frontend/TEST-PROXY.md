# Vite Proxy Testing

This directory contains test utilities to verify that the Vite proxy configuration is working correctly.

## Test Files

1. **`test-proxy.js`** - Node.js script that tests the proxy from the command line
2. **`test-proxy.html`** - Browser-based test page for visual testing

## Prerequisites

Before running tests, make sure both servers are running:

1. **Backend Server** (port 3001):
   ```bash
   cd backend
   npm start
   ```

2. **Frontend Dev Server** (port 3000):
   ```bash
   cd frontend
   npm run dev
   ```

## Running Tests

### Option 1: Command Line Test (Node.js)

Run the automated test script:

```bash
cd frontend
npm run test:proxy
```

Or directly:
```bash
node test-proxy.js
```

This will test:
- ✅ Health check endpoint through proxy
- ✅ Direct backend access (for comparison)
- ✅ List files endpoint
- ✅ Save file endpoint
- ✅ Error handling (404 responses)
- ✅ CORS preflight requests
- ✅ Proxy path rewriting
- ✅ Non-API routes (should not be proxied)

### Option 2: Browser Test (Visual)

1. Start both servers (backend and frontend)
2. Open your browser and navigate to:
   ```
   http://localhost:3000/test-proxy.html
   ```
   (The file is in the `public/` directory, so Vite serves it at the root)
3. Click "Run All Tests" button
4. Review the results visually

The browser test provides:
- Visual feedback with color-coded results
- Detailed response information
- Test summary with pass/fail counts
- Real-time testing from the browser

## What Gets Tested

### 1. Proxy Configuration
- Verifies that `/api/*` requests are correctly proxied to `http://localhost:3001`
- Ensures non-API routes are not proxied

### 2. API Endpoints
- Health check: `GET /api/health`
- List files: `GET /api/files`
- Save file: `POST /api/files/save`
- Read file: `GET /api/files/:filename`

### 3. Error Handling
- Invalid endpoints return proper 404 responses
- Error messages are correctly formatted

### 4. CORS Configuration
- CORS headers are present when needed
- Preflight requests work correctly

### 5. Response Format
- JSON responses are correctly parsed
- Content-Type headers are correct

## Expected Results

All tests should pass if:
- ✅ Backend is running on port 3001
- ✅ Frontend dev server is running on port 3000
- ✅ Vite proxy is configured correctly in `vite.config.js`
- ✅ Backend CORS is enabled

## Troubleshooting

### Tests Fail with "Cannot connect"
- **Check**: Is the backend server running on port 3001?
- **Solution**: Start the backend with `cd backend && npm start`

### Tests Fail with "fetch failed"
- **Check**: Is the frontend dev server running on port 3000?
- **Solution**: Start the frontend with `cd frontend && npm run dev`

### Proxy not working
- **Check**: Is the proxy configuration correct in `vite.config.js`?
- **Verify**: The proxy should target `http://localhost:3001` for `/api` paths

### CORS errors
- **Check**: Is CORS enabled in the backend?
- **Verify**: Backend should have `app.use(cors())` middleware

## Test Output

The command-line test provides colored output:
- 🟢 **Green**: Test passed
- 🔴 **Red**: Test failed
- 🟡 **Yellow**: Warning (non-critical issue)

Example output:
```
============================================================
Vite Proxy Configuration Test
============================================================

Testing: GET /api/health (via proxy)
  Status: 200
  CORS: ✓ (http://localhost:3000)
  Response: {"status":"ok","message":"Story Builder API is running"}

Test Summary
============================================================
Passed: 8
Failed: 0
Warnings: 0

✓ All critical tests passed!
Your Vite proxy configuration is working correctly.
```

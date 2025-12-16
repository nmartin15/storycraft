# SSE Test Suite

Comprehensive test suite for Server-Sent Events (SSE) functionality.

## Test Files

1. **`sse.test.js`** - Vitest unit tests (requires server running)
2. **`sse-manual-test.js`** - Node.js manual test script
3. **`../frontend/public/test-sse.html`** - Browser-based interactive test

## Running Tests

### Option 1: Browser Test (Recommended - Easiest)

1. Start the backend server:
   ```bash
   cd backend
   npm run dev
   ```

2. Open in browser:
   - Direct backend: `http://localhost:3001/test-sse.html`
   - Via Vite proxy: `http://localhost:3000/test-sse.html`

3. Click "Run All Tests" button

This test runs in the browser using native EventSource API and provides visual feedback.

### Option 2: Node.js Manual Test

1. Start the backend server:
   ```bash
   cd backend
   npm run dev
   ```

2. Run the manual test:
   ```powershell
   cd backend; npm run test:sse
   ```
   Or on Unix/Mac:
   ```bash
   cd backend && npm run test:sse
   ```

This uses the `eventsource` package to simulate EventSource in Node.js.

### Option 3: Vitest Unit Tests

1. Start the backend server:
   ```bash
   cd backend
   npm run dev
   ```

2. Run tests:
   ```powershell
   cd backend; npm run test:sse:vitest
   ```
   Or on Unix/Mac:
   ```bash
   cd backend && npm run test:sse:vitest
   ```

## What Gets Tested

### 1. Basic Connectivity
- ✅ SSE endpoint responds to requests
- ✅ Connection establishes successfully
- ✅ Initial connection message received

### 2. Middleware Compatibility
- ✅ Compression middleware excludes SSE routes
- ✅ pino-http middleware excludes SSE routes
- ✅ CORS headers set correctly

### 3. Message Delivery
- ✅ Messages received in correct format
- ✅ JSON parsing works correctly
- ✅ Message types are valid

### 4. Connection Lifecycle
- ✅ Client disconnection handled gracefully
- ✅ Connection state transitions correctly

### 5. Error Handling
- ✅ Invalid requests handled properly
- ✅ Error messages are informative

### 6. Concurrent Clients
- ✅ Multiple simultaneous connections work
- ✅ Each client receives messages independently

### 7. Header Validation
- ✅ All required SSE headers present
- ✅ Header values are correct
- ✅ No compression applied

## Expected Results

All tests should pass if:
- Server is running on port 3001
- SSE route is properly configured
- Middleware excludes SSE endpoints
- Headers are set correctly

## Troubleshooting

### Tests Fail: "Server is not running"
- Start the backend server: 
  - PowerShell: `cd backend; npm run dev`
  - Unix/Mac: `cd backend && npm run dev`

### Tests Fail: "Connection failed"
- Check server logs for errors
- Verify middleware excludes `/api/progress` routes
- Check compression and pino-http configuration

### Tests Fail: "No messages received"
- Check if `progressTracker.registerClient()` is called
- Verify `res.flushHeaders()` is called
- Check server console for `[ProgressTracker]` logs

### Browser Test: EventSource stuck in CONNECTING
- Check browser console for errors
- Verify you're accessing the correct URL
- Try direct backend access (port 3001) instead of proxy (port 3000)
- Check server logs to see if request reaches server

## Test Coverage

- ✅ Header validation
- ✅ Connection establishment
- ✅ Message delivery
- ✅ Multiple clients
- ✅ Error handling
- ✅ Middleware compatibility


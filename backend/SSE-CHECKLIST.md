# SSE (Server-Sent Events) Compatibility Checklist

When adding or modifying SSE endpoints, verify these items:

## ✅ Middleware Compatibility

### 1. Compression Middleware
- **Issue**: Compression buffers responses, breaking SSE streaming
- **Fix**: Exclude `/api/progress` from compression
- **Status**: ✅ Fixed in `server.js`

### 2. HTTP Logging Middleware (pino-http)
- **Issue**: Can interfere with streaming responses
- **Fix**: Exclude `/api/progress` from pino-http
- **Status**: ✅ Fixed in `server.js`

### 3. Body Parsing Middleware
- **Issue**: Not applicable (SSE uses GET requests)
- **Status**: ✅ Safe

### 4. Static File Middleware
- **Issue**: Must be mounted AFTER API routes
- **Status**: ✅ Correct order in `server.js`

## ✅ Response Headers

SSE endpoints MUST set these headers:
- `Content-Type: text/event-stream`
- `Cache-Control: no-cache`
- `Connection: keep-alive`
- `X-Accel-Buffering: no` (for nginx/proxy compatibility)

## ✅ Response Handling

1. **Flush headers immediately**: Call `res.flushHeaders()` after setting headers
2. **Don't end the response**: Keep connection open for streaming
3. **Handle client disconnects**: Listen for `res.on('close')` and clean up

## ✅ Proxy Configuration (Vite)

If using Vite dev server proxy:
- Set `buffer: false` in proxy config
- Ensure `ws: true` for WebSocket support (SSE uses HTTP, not WS, but helps)
- Test both proxy and direct backend access

## ✅ Testing

Before deploying SSE endpoints:
1. Test direct backend access (no proxy)
2. Test through Vite proxy (if applicable)
3. Verify EventSource `readyState` transitions: CONNECTING (0) → OPEN (1)
4. Check server logs for connection establishment
5. Verify messages are received in browser console

## Common Issues

1. **EventSource stuck in CONNECTING (readyState: 0)**
   - Check if request reaches server (server logs)
   - Verify middleware isn't buffering
   - Check proxy configuration
   - Verify headers are set correctly

2. **Connection opens but no messages received**
   - Verify `res.write()` is being called
   - Check message format: `data: {json}\n\n`
   - Verify client is registered in progressTracker

3. **Connection closes immediately**
   - Check for errors in server logs
   - Verify response isn't being ended prematurely
   - Check for middleware errors


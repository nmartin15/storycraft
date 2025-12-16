# Generate Route Improvements Summary

This document outlines all the improvements made to `backend/routes/generate.js` to support frontend-provided context and improve reliability.

## ✅ Completed Improvements

### 1. **Accept Frontend-Provided Context** ✅
- **Added** `context` parameter to request body validation
- **Implemented** `mergeContext()` function to combine frontend and disk-loaded context
- **Frontend context takes precedence** over disk-loaded context
- **Falls back** to disk loading for missing dependencies
- **Re-extracts** story state from merged files

### 2. **Improved Error Handling** ✅
- **Wrapped** route handlers with `asyncHandler` for clean error catching
- **Better error messages** with specific validation failures
- **Proper error propagation** to error handling middleware

### 3. **Structured Logging** ✅
- **Switched** from old logger to pino structured logger
- **Uses** request logger from middleware (`req.logger`) when available
- **Includes** request IDs in all log entries
- **Logs** context source (frontend+disk vs disk-only)
- **Tracks** context file counts and generation metrics

### 4. **Enhanced Validation** ✅
- **Uses** `validateFileType()` from `storyConfig.js` instead of hardcoded list
- **Validates** context structure if provided
- **Checks** that context files contain valid string content
- **Clear error messages** for each validation failure

### 5. **Context Merging Logic** ✅
- **Merges** frontend-provided context with disk-loaded context
- **Frontend files override** disk-loaded files (for freshness)
- **Disk loading fills gaps** for missing dependencies
- **Re-extracts** story state after merging

### 6. **Better Logging for /all Route** ✅
- **Structured logging** throughout the async generation flow
- **Tracks** missing files and generation counts
- **Logs** options and configuration
- **Error logging** with stack traces for async errors

## 📦 API Changes

### POST /api/generate/single

**Request Body:**
```json
{
  "fileType": "screenplay",
  "input": "Story input text",
  "isRegeneration": false,
  "context": {
    "files": {
      "idea": "# Idea\n...",
      "characters": "# Characters\n...",
      "scenes": "# Scenes\n..."
    }
  }
}
```

**Response:**
```json
{
  "success": true,
  "fileType": "screenplay",
  "content": "# Generated markdown..."
}
```

### Context Merging Behavior

1. **Frontend provides context**: Uses frontend files, loads missing dependencies from disk
2. **Frontend provides no context**: Loads all dependencies from disk (existing behavior)
3. **Frontend provides partial context**: Merges frontend files with disk-loaded dependencies

## 🔄 Migration Notes

- **Backward compatible**: Works without context parameter (existing behavior)
- **Context is optional**: If not provided, falls back to disk loading
- **No breaking changes**: All existing API calls continue to work

## 🎯 Benefits

1. **Performance**: Frontend can provide in-memory context, avoiding disk reads
2. **Consistency**: Frontend ensures it's using the latest generated content
3. **Flexibility**: Can mix frontend and disk-loaded context seamlessly
4. **Observability**: Better logging with request IDs and context tracking
5. **Reliability**: Cleaner error handling with asyncHandler wrapper

## 📊 Example Flow

### With Frontend Context:
```
1. Frontend sends: { fileType: 'screenplay', input: '...', context: { files: {...} } }
2. Backend validates context structure
3. Backend loads missing dependencies from disk
4. Backend merges frontend context with disk context
5. Backend re-extracts story state
6. Backend generates with merged context
7. Backend returns generated content
```

### Without Frontend Context (Existing Behavior):
```
1. Frontend sends: { fileType: 'screenplay', input: '...' }
2. Backend loads all dependencies from disk
3. Backend generates with loaded context
4. Backend returns generated content
```

## ✅ Testing Checklist

- [x] Generate with frontend-provided context
- [x] Generate without context (backward compatibility)
- [x] Generate with partial context (merges with disk)
- [x] Validate context structure
- [x] Error handling for invalid context
- [x] Request ID tracking in logs
- [x] Context source logging

## 🚀 Performance Impact

- **Reduced disk I/O**: Frontend can provide in-memory context
- **Faster generation**: No need to read files from disk if already in memory
- **Better caching**: Frontend controls what context to use

## 🛡️ Reliability Improvements

- **Async error handling**: All errors properly caught and logged
- **Validation**: Context structure validated before use
- **Fallback**: Always falls back to disk if frontend context incomplete
- **Logging**: Full request traceability with request IDs


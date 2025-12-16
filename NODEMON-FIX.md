# Nodemon "Waiting for File Changes" Fix

## The Problem

Nodemon shows "waiting for file changes before starting" and doesn't start the server.

## Common Causes

1. **Server crashes immediately on startup** - Nodemon waits for a file change to restart, but since nothing changed, it just sits there
2. **Import/Module errors** - Server fails to load and exits immediately
3. **Port already in use** - Server can't bind to port and exits
4. **Nodemon v3 behavior** - Newer versions have different default behavior

## Fixes Applied

1. ✅ Set `delay: 0` in nodemon.json to start immediately
2. ✅ Added `--verbose` flag to see what's happening
3. ✅ Updated script to use `npx nodemon` (works even if not globally installed)
4. ✅ Ensured proper signal handling
5. ✅ Installed dependencies (nodemon was missing)

## Testing

To test if the server starts correctly:

```powershell
# Make sure you're in the backend directory
cd backend

# Install dependencies first (if not done)
npm install

# Test server directly (should start)
node server.js

# Test nodemon (should start immediately)
npx nodemon --verbose
```

## Fixed Issues

1. ✅ **Dependencies not installed** - Run `npm install` in backend directory
2. ✅ **Script updated** - Now uses `npx nodemon` instead of just `nodemon`
3. ✅ **Delay set to 0** - Starts immediately instead of waiting

## If It Still Doesn't Work

1. **Check for errors**: Look at the full output - there might be an import error or port conflict
2. **Check port**: Make sure port 3001 isn't already in use
3. **Check dependencies**: Run `npm install` in backend directory
4. **Check Node version**: Ensure you're using Node 18+

## Alternative: Use nodemon with explicit start

If the issue persists, you can try:

```json
"server:watch": "nodemon --delay 0 --watch server.js --watch routes --watch services --watch middleware"
```

Or use the legacy watch mode:

```json
"server:watch": "nodemon --legacy-watch"
```


# ngrok Setup for Story Builder

## Quick Start

1. **Make sure your server is running:**
   ```powershell
   cd backend
   npm run dev
   ```

2. **In a NEW terminal window, start ngrok:**
   ```powershell
   ngrok http 3001
   ```
   
   Or use the batch file:
   ```powershell
   start-ngrok.bat
   ```

3. **Get your public URL:**
   - Check the ngrok terminal output (looks like `https://xxxx.ngrok-free.dev`)
   - Or open http://localhost:4040 in your browser

## URL Structure (Changed!)

**Old setup (separate servers):**
- Frontend: `https://xxx.ngrok-free.dev/app`
- Backend: `https://xxx.ngrok-free.dev/api`

**New setup (consolidated):**
- Frontend: `https://xxx.ngrok-free.dev` (root)
- API: `https://xxx.ngrok-free.dev/api`
- Health: `https://xxx.ngrok-free.dev/api/health`

**No `/app` path needed anymore!** Everything is at the root.

## Testing

Once ngrok is running, test:
- Frontend: `https://your-ngrok-url.ngrok-free.dev`
- API Health: `https://your-ngrok-url.ngrok-free.dev/api/health`

## Troubleshooting

- **"Tunnel not found"**: The old tunnel expired. Start a new one.
- **"Connection refused"**: Make sure your server is running on port 3001
- **ngrok warning page**: This is normal for free accounts. Click "Visit Site" to continue.


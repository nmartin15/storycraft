# How to Start Story Builder

## Quick Start (Single Server - Recommended)

Everything runs on **port 3001** from one command:

**From root directory:**
```powershell
npm run dev
```

**Or from backend directory:**
```powershell
cd backend
npm run dev
```

**Or use the batch file (Windows):**
```powershell
start-dev.bat
```

This will:
- ✅ Build the frontend automatically
- ✅ Watch for frontend changes and rebuild (auto-rebuild)
- ✅ Start the backend server with auto-reload (nodemon)
- ✅ Serve both API and frontend from `http://localhost:3001`

**Access the app:** `http://localhost:3001`

## Production Build

For production, build first then start:

```powershell
cd backend
npm run build-frontend
npm start
```

## Testing

1. **Local test:** Open `http://localhost:3001` in your browser
2. **API test:** Open `http://localhost:3001/api/health` (should return JSON)

## Sharing with ngrok

1. **Start the server** (using one of the methods above)
2. **In a separate terminal, run:**
   ```powershell
   ngrok http 3001
   ```
3. **Share the ngrok URL** (e.g., `https://abc123.ngrok-free.dev`)

## Troubleshooting

- **Port 3001 in use?** Kill the process or change PORT in `.env`
- **Frontend not showing?** Make sure `frontend/dist` folder exists (run `npm run build` in frontend)
- **Dependencies missing?** Run `npm install` in both `backend` and `frontend` directories

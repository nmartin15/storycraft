# Troubleshooting Connection Issues

## Quick Fix Steps

### 1. Make sure both servers are running:

**Terminal 1 - Backend:**
```bash
cd backend
npm install  # if you haven't already
npm start
```
You should see: `Story Builder server running on http://localhost:3001`

**Terminal 2 - Frontend:**
```bash
cd frontend
npm install  # if you haven't already
npm run dev
```
You should see: `Local: http://localhost:3000`

### 2. Verify servers are running:

Open these URLs in your browser:
- Backend: http://localhost:3001/api/health (should show JSON with status: "ok")
- Frontend: http://localhost:3000 (should show the app)

### 3. Common Issues:

**"Connection Failed" or "Cannot connect to backend":**
- Make sure backend is running on port 3001
- Check the backend terminal for errors
- Try accessing http://localhost:3001/api/health directly

**Frontend shows but API calls fail:**
- Check that backend is running
- Check browser console (F12) for CORS errors
- Verify Vite proxy is working (check frontend terminal for proxy logs)

**Port already in use:**
- Kill the process using the port:
  ```bash
  # Windows PowerShell
  Get-NetTCPConnection -LocalPort 3001 | Select-Object -ExpandProperty OwningProcess | ForEach-Object { Stop-Process -Id $_ }
  Get-NetTCPConnection -LocalPort 3000 | Select-Object -ExpandProperty OwningProcess | ForEach-Object { Stop-Process -Id $_ }
  ```

**Dependencies not installed:**
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 4. Test the connection:

Open browser console (F12) and run:
```javascript
fetch('http://localhost:3001/api/health')
  .then(r => r.json())
  .then(console.log)
  .catch(console.error)
```

If this works, the backend is fine. If not, check the backend server.

### 5. Check for specific errors:

- **"Module not found"**: Run `npm install` in the affected directory
- **"Port 3001 already in use"**: Kill the process using that port
- **"ECONNREFUSED"**: Backend is not running
- **CORS errors**: Backend CORS is configured, but check if backend is actually running

## Still having issues?

1. Check both terminal windows for error messages
2. Check browser console (F12) for specific error messages
3. Verify Node.js version: `node --version` (should be 18+)
4. Try restarting both servers

import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs-extra';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const FRONTEND_DIST = path.join(__dirname, '../../frontend/dist');

/**
 * Get the frontend dist directory path
 */
export function getFrontendDistPath() {
  return FRONTEND_DIST;
}

/**
 * Check if frontend is built
 */
export async function isFrontendBuilt() {
  const indexPath = path.join(FRONTEND_DIST, 'index.html');
  return await fs.pathExists(indexPath);
}

/**
 * Get the building message HTML
 */
export function getBuildingMessage() {
  return `
    <!DOCTYPE html>
    <html>
      <head>
        <title>Story Builder - Building...</title>
        <meta http-equiv="refresh" content="3">
        <style>
          body { font-family: system-ui, sans-serif; max-width: 600px; margin: 50px auto; padding: 20px; }
          h1 { color: #333; }
          .info { background: #f0f0f0; padding: 15px; border-radius: 5px; margin: 20px 0; }
          code { background: #e0e0e0; padding: 2px 6px; border-radius: 3px; }
        </style>
      </head>
      <body>
        <h1>🚀 StoryCraft</h1>
        <div class="info">
          <p><strong>Frontend is building...</strong></p>
          <p>Please wait a moment and the page will refresh automatically.</p>
          <p>If this persists, make sure you're running:</p>
          <p><code>npm run dev</code> in the backend directory</p>
        </div>
        <p><small>This page will auto-refresh every 3 seconds.</small></p>
      </body>
    </html>
  `;
}

/**
 * Setup static file serving for frontend
 * @param {express.Application} app - Express app instance
 */
export function setupStaticServing(app) {
  // Serve static files from frontend dist directory
  app.use(express.static(FRONTEND_DIST));

  // Serve index.html for all non-API routes (SPA routing)
  app.get('*', async (req, res, next) => {
    if (!req.path.startsWith('/api')) {
      const indexPath = path.join(FRONTEND_DIST, 'index.html');
      
      // Check if file exists, if not show helpful message
      const exists = await fs.pathExists(indexPath);
      if (!exists) {
        return res.send(getBuildingMessage());
      }
      
      res.sendFile(indexPath, (err) => {
        if (err) {
          // Error already handled by Express, just log it
          if (!res.headersSent) {
            res.status(500).json({
              error: 'Failed to serve frontend',
              message: 'Frontend file could not be served'
            });
          }
        }
      });
    } else {
      next();
    }
  });
}


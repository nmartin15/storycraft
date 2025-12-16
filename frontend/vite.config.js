import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // For development, you can still run frontend separately on 3000
  // But in production, backend serves the built frontend
  server: {
    port: 3000,
    host: true, // Allow external connections
    allowedHosts: [
      'localhost',
      '.ngrok-free.dev',
      '.ngrok.io',
      '.ngrok.app'
    ],
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
        ws: true,
        // Critical for SSE: don't buffer streaming responses
        buffer: false,
        configure: (proxy, _options) => {
          proxy.on('error', (err, _req, _res) => {
            console.log('Proxy error:', err);
          });
          proxy.on('proxyReq', (proxyReq, req, _res) => {
            if (req.url && req.url.includes('/progress/')) {
              console.log(`[Proxy] SSE request: ${req.method} ${req.url}`);
            }
          });
          proxy.on('proxyRes', (proxyRes, req, res) => {
            // For SSE endpoints, ensure streaming is enabled
            if (req.url && req.url.includes('/progress/')) {
              console.log('[Proxy] SSE response detected, ensuring streaming');
              // Remove any buffering headers
              delete proxyRes.headers['content-encoding'];
              // Ensure connection stays alive
              proxyRes.headers['connection'] = 'keep-alive';
            }
          });
        }
      }
    }
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false
  }
});


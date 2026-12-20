import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'child_process';

let appVersion = 'Subtie_Enhanced_Dec_2026';
try {
  appVersion = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim() || appVersion;
} catch (_) {}
const buildTime = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __BUILD_TIME__: JSON.stringify(buildTime)
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true
      },
      '/uploads': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true
      },
      '/socket.io': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
        ws: true
      }
    }
  },
  build: {
    emptyOutDir: false
  }
});

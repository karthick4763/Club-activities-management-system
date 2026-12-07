import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const BASE_PATH = '/alumnimain/clubactivities';

export default defineConfig({
  base: `${BASE_PATH}/`,
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 3005,
    fs: {
      strict: false
    },
    proxy: {
      [`${BASE_PATH}/api`]: {
        target: 'http://127.0.0.1:5005',
        changeOrigin: true
      },
      [`${BASE_PATH}/sso`]: {
        target: 'http://127.0.0.1:5005',
        changeOrigin: true
      },
      [`${BASE_PATH}/uploads`]: {
        target: 'http://127.0.0.1:5005',
        changeOrigin: true
      },
      '/api': {
        target: 'http://127.0.0.1:5005',
        changeOrigin: true
      },
      '/uploads': {
        target: 'http://127.0.0.1:5005',
        changeOrigin: true
      }
    }
  }
});

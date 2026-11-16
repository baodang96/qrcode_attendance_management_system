import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

export default defineConfig({
  plugins: [
    react(),
    basicSsl() // Tự động tạo chứng chỉ SSL cho localhost và IP mạng LAN
  ],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8386',
        changeOrigin: true,
        secure: false,
      },
      '/ws': {
        target: 'http://localhost:8386',
        changeOrigin: true,
        ws: true,
      },
    },
  },
  preview: {
    host: true,
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8386',
        changeOrigin: true,
        secure: false,
      },
      '/ws': {
        target: 'http://localhost:8386',
        changeOrigin: true,
        ws: true,
      },
    },
  },
});

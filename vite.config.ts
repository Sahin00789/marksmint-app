import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return;
          if (id.includes('pdfjs-dist')) return 'pdfjs';
          if (
            id.includes('@react-pdf') ||
            id.includes('/pdfkit') ||
            id.includes('/fontkit') ||
            id.includes('/yoga-layout') ||
            id.includes('/linebreak') ||
            id.includes('/unicode-')
          ) {
            return 'react-pdf';
          }
          if (id.includes('framer-motion')) return 'motion';
          if (id.includes('xlsx')) return 'xlsx';
          if (id.includes('@tanstack/react-query')) return 'react-query';
          if (id.includes('react-router') || id.includes('react-dom') || id.includes('/react/')) {
            return 'react-vendor';
          }
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        ws: true,
      },
    },
  },
});

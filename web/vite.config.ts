import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// In `npm run dev`, /api/* is forwarded to eModul just like the Pages Function does in production.
const apiProxy = {
  '/api': {
    target: 'https://emodul.eu',
    changeOrigin: true,
    rewrite: (p: string) => p.replace(/^\/api\//, '/api/v1/'),
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { proxy: apiProxy },
});

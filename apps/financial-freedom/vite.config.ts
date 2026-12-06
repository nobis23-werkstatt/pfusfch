import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  /* assetsInlineLimit 0: small fonts stay files instead of data: URIs, which the CSP (font-src 'self') would block */
  build: { target: 'es2022', sourcemap: false, assetsInlineLimit: 0 },
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' để chạy được ở bất kỳ đường dẫn nào (GitHub Pages, Netlify, mở thư mục con...)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 2000 },
});

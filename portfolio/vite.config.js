import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        'video-editing': resolve(__dirname, 'work/video-editing.html'),
        'ai-ads': resolve(__dirname, 'work/ai-ads.html'),
        automation: resolve(__dirname, 'work/automation.html'),
        'websites-apps': resolve(__dirname, 'work/websites-apps.html'),
      },
    },
  },
});

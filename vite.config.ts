import react from '@vitejs/plugin-react';
import { miniappManifest } from '@heybox/hb-sdk/vite';
import { defineConfig } from 'vitest/config';
import { handwriting } from './tools/handwriting.ts';

export default defineConfig({
  plugins: [react(), handwriting('Yozai', { keepBeside: false }), miniappManifest()],
  // Heybox serves the mini-program from its own path, so keep every resource relative.
  base: './',
  // the page lies on the computer that shows it: there is nothing to gain by splitting its code
  build: { target: 'esnext', chunkSizeWarningLimit: 3000, license: { fileName: 'licenses.md' } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    // some of them lay whole tables or make every model there is, which takes its time where there is much else to do
    testTimeout: 60_000,
  },
});

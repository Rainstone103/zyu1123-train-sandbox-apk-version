import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { handwriting } from './tools/handwriting.ts';

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [react(), handwriting('Yozai')],
  // The simple release leaves the eight AI layouts out of the bundle altogether.
  ...(process.env.VITE_SIMPLE === '1'
    ? { resolve: { alias: [{ find: /^(?:\.\.\/)+data\/aiLayouts$/, replacement: here('./src/data/aiLayouts.simple.ts') }] } }
    : {}),
  // the page lies on the computer that shows it: there is nothing to gain by splitting its code
  build: { chunkSizeWarningLimit: 3000, license: { fileName: 'licenses.md' } },
  worker: { format: 'es' },
  test: {
    environment: 'node',
    include: ['{src,desktop}/**/*.test.ts'],
    // some of them lay whole tables or make every model there is, which takes its time where there is much else to do
    testTimeout: 60_000,
  },
});

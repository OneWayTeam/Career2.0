import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { themeHtml } from './theme-html';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const packagesDir = path.resolve(currentDir, '../../packages');

export default defineConfig({
  plugins: [themeHtml(), react()],
  resolve: {
    alias: {
      '@': path.resolve(currentDir, 'src'),
      '@career-nav/api-contracts': path.join(packagesDir, 'api-contracts/src/index.ts'),
      '@career-nav/design-tokens': path.join(packagesDir, 'design-tokens/src/index.ts'),
      '@career-nav/domain': path.join(packagesDir, 'domain/src/index.ts'),
      '@career-nav/shared-types': path.join(packagesDir, 'shared-types/src/index.ts'),
      '@career-nav/shared-validation': path.join(packagesDir, 'shared-validation/src/index.ts'),
    },
  },
  server: {
    port: 3001,
    host: '0.0.0.0',
  },
});

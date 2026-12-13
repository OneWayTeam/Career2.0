import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const apiDistEntry = path.resolve(currentDir, '../api/dist/main.js');
const apiCommand =
  process.env.PLAYWRIGHT_API_COMMAND ??
  (existsSync(apiDistEntry) ? 'node ../api/dist/main.js' : 'npm --prefix ../api run start');

const e2eDatabaseUrl = process.env.E2E_FULLSTACK_DATABASE_URL?.trim();
if (!e2eDatabaseUrl) {
  throw new Error(
    'E2E_FULLSTACK_DATABASE_URL must be explicitly set to a dedicated E2E PostgreSQL database before running web:e2e:fullstack.',
  );
}

const apiPort = process.env.PLAYWRIGHT_FULLSTACK_API_PORT?.trim() || '3100';
const webPort = process.env.PLAYWRIGHT_FULLSTACK_WEB_PORT?.trim() || '3101';
const webBaseUrl = `http://localhost:${webPort}`;
const apiBaseUrl = `http://localhost:${apiPort}/api/v1`;

const apiEnv: Record<string, string> = {
  NODE_ENV: process.env.PLAYWRIGHT_API_NODE_ENV ?? 'test',
  API_PORT: apiPort,
  API_HOST: '0.0.0.0',
  CORS_ORIGINS: `http://localhost:${webPort},http://127.0.0.1:${webPort}`,
  DATABASE_URL: e2eDatabaseUrl,
  E2E_FULLSTACK_DATABASE_URL: e2eDatabaseUrl,
};

export default defineConfig({
  testDir: './e2e-fullstack',
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  // Mutating full-stack tests must never silently retry on dirty database state.
  retries: 0,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  reporter: 'list',
  use: {
    baseURL: webBaseUrl,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium-fullstack',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.PLAYWRIGHT_CHROME_EXECUTABLE
          ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROME_EXECUTABLE } }
          : {}),
      },
    },
  ],
  webServer: [
    {
      command: apiCommand,
      url: `http://127.0.0.1:${apiPort}/api/v1/health/ready`,
      // Never reuse a developer's running API server (which may point at a non-E2E DB).
      reuseExistingServer: false,
      timeout: 120_000,
      env: apiEnv,
    },
    {
      command: `npm run dev -- --port ${webPort} --strictPort`,
      url: webBaseUrl,
      // Never reuse a developer's running Vite server (which may point at another API port).
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        VITE_API_URL: apiBaseUrl,
      },
    },
  ],
});

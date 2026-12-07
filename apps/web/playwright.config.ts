import { defineConfig, devices } from '@playwright/test';

const isOrgWorkflowE2E = Boolean(process.env.ORG_WORKFLOW_E2E_PASSWORD);

if (isOrgWorkflowE2E && !process.env.DATABASE_URL) {
  throw new Error(
    'Set DATABASE_URL to a disposable, migrated and seeded PostgreSQL database for organization E2E tests.',
  );
}

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3001',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.PLAYWRIGHT_CHROME_EXECUTABLE
          ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROME_EXECUTABLE } }
          : {}),
      },
    },
  ],
  webServer: isOrgWorkflowE2E
    ? [
        // Start isolated API and Vite servers against the caller-provided DATABASE_URL.
        {
          command: 'npm run start --workspace=@career-nav/api',
          url: 'http://localhost:3011/api/v1/health/ready',
          reuseExistingServer: false,
          timeout: 120_000,
          env: {
            API_HOST: '127.0.0.1',
            API_PORT: '3011',
            API_PREFIX: 'api/v1',
            NODE_ENV: 'test',
            CORS_ORIGINS: 'http://localhost:3001',
          },
        },
        {
          command: 'npm run dev -- --strictPort',
          url: 'http://localhost:3001',
          reuseExistingServer: false,
          env: {
            VITE_API_URL: 'http://localhost:3011/api/v1',
            VITE_DATA_SOURCE: 'api',
          },
        },
      ]
    : {
        command: 'npm run dev',
        url: 'http://localhost:3001',
        reuseExistingServer: !process.env.CI,
      },
});

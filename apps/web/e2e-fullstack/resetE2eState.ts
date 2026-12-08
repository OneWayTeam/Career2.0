import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, '../../..');

/**
 * Resets only the explicit E2E fixture records in the dedicated E2E PostgreSQL database
 * before every mutating full-stack test attempt (including any CLI-forced retry).
 */
export function resetE2eDatabase(): void {
  const e2eDbUrl = process.env.E2E_FULLSTACK_DATABASE_URL?.trim();
  if (!e2eDbUrl) {
    throw new Error(
      'E2E_FULLSTACK_DATABASE_URL must be set to reset the dedicated E2E database before tests.',
    );
  }

  const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  execFileSync(npmBin, ['run', 'db:prepare-e2e', '--workspace=@career-nav/api'], {
    cwd: repoRoot,
    stdio: 'pipe',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      E2E_FULLSTACK_DATABASE_URL: e2eDbUrl,
    },
  });
}

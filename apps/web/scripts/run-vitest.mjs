import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const vitestPkgPath = require.resolve('vitest/package.json');
const vitestBin = path.join(path.dirname(vitestPkgPath), 'vitest.mjs');

const rawArgs = process.argv.slice(2);
const hasRunInBand = rawArgs.includes('--runInBand');
const forwardedArgs = rawArgs.filter((arg) => arg !== '--runInBand');

const vitestArgs = ['run', '--passWithNoTests'];
if (hasRunInBand && !forwardedArgs.includes('--no-file-parallelism')) {
  vitestArgs.push('--no-file-parallelism');
}
vitestArgs.push(...forwardedArgs);

const child = spawn(process.execPath, [vitestBin, ...vitestArgs], {
  stdio: 'inherit',
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});

child.on('error', (error) => {
  console.error('Failed to launch Vitest:', error);
  process.exit(1);
});

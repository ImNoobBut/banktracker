import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
dotenv.config({ path: path.join(backendDir, '.env.test') });

const env = {
  ...process.env,
  NODE_ENV: 'test',
  DATABASE_URL: process.env.DATABASE_URL,
};

const migrate = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
  cwd: backendDir,
  env,
  stdio: 'inherit',
  shell: true,
});
if (migrate.status !== 0) process.exit(migrate.status ?? 1);

const tests = spawnSync('npx', ['vitest', 'run'], {
  cwd: backendDir,
  env,
  stdio: 'inherit',
  shell: true,
});
process.exit(tests.status ?? 1);

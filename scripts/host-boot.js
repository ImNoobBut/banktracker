'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { assertMysqlDatabaseUrl } = require('./database-url');

const ROOT_DIR = path.resolve(__dirname, '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const PROVISION_MARKER = path.join(ROOT_DIR, '.host-provisioned');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const text = fs.readFileSync(filePath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function runNode(scriptPath, args) {
  const result = spawnSync(process.execPath, [scriptPath, ...args], {
    cwd: BACKEND_DIR,
    stdio: 'inherit',
    env: process.env,
  });
  return result.status || 0;
}

function runNodeOrExit(scriptPath, args) {
  const status = runNode(scriptPath, args);
  if (status !== 0) process.exit(status);
}

function backendReady() {
  const expressPkg = path.join(BACKEND_DIR, 'node_modules', 'express', 'package.json');
  const prismaCli = path.join(BACKEND_DIR, 'node_modules', 'prisma', 'build', 'index.js');
  const client = path.join(BACKEND_DIR, 'node_modules', '.prisma', 'client', 'index.js');
  return fs.existsSync(expressPkg) && fs.existsSync(prismaCli) && fs.existsSync(client);
}

function ensureBackendReady() {
  if (backendReady()) return;

  console.log('Backend packages are missing. Running host install...');
  const install = spawnSync(process.execPath, [path.join(ROOT_DIR, 'scripts', 'host-install.js')], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
    env: process.env,
  });
  if (install.status !== 0) process.exit(install.status || 1);
}

function applyMigrations() {
  assertMysqlDatabaseUrl(process.env);

  const prismaCli = path.join(BACKEND_DIR, 'node_modules', 'prisma', 'build', 'index.js');
  for (let attempt = 1; attempt <= 8; attempt += 1) {
    console.log(`Applying database migrations (attempt ${attempt}/8)...`);
    const result = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
      cwd: BACKEND_DIR,
      encoding: 'utf8',
      env: process.env,
    });
    if (result.stdout) process.stdout.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
    const status = result.status || 0;
    if (status === 0) return;
    const output = `${result.stdout || ''}\n${result.stderr || ''}`;
    if (output.includes('P1012') || output.includes('must start with the protocol')) {
      console.error('DATABASE_URL is invalid. Fix /home/container/.env and start again.');
      process.exit(1);
    }
    console.error('Database is not ready yet. Retrying in 5 seconds...');
    sleep(5000);
  }
  console.error('Could not apply migrations. Check DATABASE_URL, MySQL host, and remote access.');
  process.exit(1);
}

function provisionIfNeeded() {
  if (fs.existsSync(PROVISION_MARKER)) {
    console.log('Joint account and users are already provisioned.');
    return;
  }

  const seedJs = path.join(BACKEND_DIR, 'dist', 'scripts', 'seed.js');
  if (!fs.existsSync(seedJs)) {
    console.error('Compiled seed script not found at backend/dist/scripts/seed.js.');
    process.exit(1);
  }
  console.log('Seeding joint-account configuration...');
  runNodeOrExit(seedJs, []);

  const setupJs = path.join(BACKEND_DIR, 'dist', 'scripts', 'setup.js');
  if (!fs.existsSync(setupJs)) {
    console.error('Compiled setup script not found at backend/dist/scripts/setup.js.');
    process.exit(1);
  }
  console.log('Provisioning Zy and Icy accounts if needed...');
  runNodeOrExit(setupJs, []);
  fs.writeFileSync(PROVISION_MARKER, `${new Date().toISOString()}\n`);
}

function prepareDatabase() {
  applyMigrations();
  provisionIfNeeded();
}

function bootHost() {
  loadEnvFile(path.join(ROOT_DIR, '.env'));
  loadEnvFile(path.join(BACKEND_DIR, '.env'));
  if (process.env.DATABASE_URL) {
    const { applyDatabaseUrl } = require('./database-url');
    applyDatabaseUrl(process.env);
  }
  ensureBackendReady();
  prepareDatabase();
}

module.exports = { bootHost };

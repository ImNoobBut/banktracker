'use strict';

const path = require('path');
const fs = require('fs');
const { spawnSync } = require('child_process');
const { bootHost } = require('./scripts/host-boot');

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

loadEnvFile(path.join(__dirname, '.env'));
loadEnvFile(path.join(__dirname, 'backend', '.env'));

if (process.env.SERVER_PORT && !process.env.PORT) {
  process.env.PORT = process.env.SERVER_PORT;
}
if (process.env.SERVER_PORT) {
  process.env.PORT = process.env.SERVER_PORT;
}

process.env.NODE_ENV = process.env.NODE_ENV || 'production';

if (process.env.SERVER_PORT && process.env.ZYICY_HEAP_CAPPED !== '1') {
  process.env.ZYICY_HEAP_CAPPED = '1';
  const current = process.env.NODE_OPTIONS || '';
  if (!/--max-old-space-size=\d+/.test(current)) {
    process.env.NODE_OPTIONS = `${current} --max-old-space-size=140`.trim();
  }
  const relaunch = spawnSync(process.execPath, process.argv.slice(1), {
    stdio: 'inherit',
    env: process.env,
  });
  process.exit(relaunch.status || 0);
}

if (!fs.existsSync(path.join(__dirname, '.env')) && !process.env.DATABASE_URL) {
  console.error('No .env file found. Create /home/container/.env with DATABASE_URL and secrets before starting.');
}

bootHost();

const serverPath = path.join(__dirname, 'backend', 'dist', 'server.js');
if (!fs.existsSync(serverPath)) {
  console.error('Compiled server not found at backend/dist/server.js. Run npm run build first.');
  process.exit(1);
}

require(serverPath);

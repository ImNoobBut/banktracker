'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { applyDatabaseUrl } = require('./database-url');

const ROOT_DIR = path.resolve(__dirname, '..');
const BACKEND_DIR = path.join(ROOT_DIR, 'backend');
const FRONTEND_DIR = path.join(ROOT_DIR, 'frontend');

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

function hosted() {
  return Boolean(process.env.SERVER_PORT);
}

function run(command, args, cwd, useShell) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: process.env,
    shell: Boolean(useShell),
  });
  if (result.status !== 0) {
    process.exit(result.status || 1);
  }
}

function npmInstall(prefix, omitDev) {
  const args = ['install', '--prefix', prefix, '--no-fund', '--no-audit'];
  if (omitDev) args.push('--omit=dev');
  console.log(`Installing packages in ${prefix}${omitDev ? ' (production)' : ''}...`);
  run(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, ROOT_DIR, process.platform === 'win32');
}

function prismaCli() {
  return path.join(BACKEND_DIR, 'node_modules', 'prisma', 'build', 'index.js');
}

function prismaClient() {
  return path.join(BACKEND_DIR, 'node_modules', '.prisma', 'client', 'index.js');
}

function packageStamp() {
  return path.join(BACKEND_DIR, 'node_modules', '.zyicy-packages');
}

function backendPackagesCurrent() {
  const expressPkg = path.join(BACKEND_DIR, 'node_modules', 'express', 'package.json');
  const stamp = packageStamp();
  if (!fs.existsSync(expressPkg) || !fs.existsSync(prismaCli()) || !fs.existsSync(stamp)) return false;
  const stampTime = fs.statSync(stamp).mtimeMs;
  const pkgTime = fs.statSync(path.join(BACKEND_DIR, 'package.json')).mtimeMs;
  const lockPath = path.join(BACKEND_DIR, 'package-lock.json');
  const lockTime = fs.existsSync(lockPath) ? fs.statSync(lockPath).mtimeMs : 0;
  return stampTime >= pkgTime && stampTime >= lockTime;
}

function prismaClientFresh() {
  const client = prismaClient();
  const schema = path.join(BACKEND_DIR, 'prisma', 'schema.prisma');
  if (!fs.existsSync(client) || !fs.existsSync(schema)) return false;
  return fs.statSync(client).mtimeMs >= fs.statSync(schema).mtimeMs;
}

function generatePrisma() {
  const cli = prismaCli();
  if (!fs.existsSync(cli)) {
    console.error('Prisma CLI is missing after backend install.');
    process.exit(1);
  }
  if (prismaClientFresh()) {
    console.log('Prisma client is already generated.');
    return;
  }
  console.log('Generating Prisma client...');
  run(process.execPath, [cli, 'generate'], BACKEND_DIR, false);
}

function reclaimHostedDisk() {
  if (!hosted()) return;
  const frontendModules = path.join(FRONTEND_DIR, 'node_modules');
  if (fs.existsSync(frontendModules) && fs.existsSync(path.join(FRONTEND_DIR, 'dist', 'index.html'))) {
    console.log('Removing frontend/node_modules to free disk space...');
    fs.rmSync(frontendModules, { recursive: true, force: true });
  }
  console.log('Clearing npm cache...');
  run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['cache', 'clean', '--force'], ROOT_DIR, process.platform === 'win32');
}

function main() {
  loadEnvFile(path.join(ROOT_DIR, '.env'));
  loadEnvFile(path.join(BACKEND_DIR, '.env'));
  if (process.env.DATABASE_URL) applyDatabaseUrl(process.env);

  if (!fs.existsSync(path.join(BACKEND_DIR, 'package.json'))) {
    console.error('backend/package.json is missing.');
    process.exit(1);
  }

  const productionInstall = hosted();
  if (backendPackagesCurrent()) {
    console.log('Backend packages are already installed.');
  } else {
    npmInstall('backend', productionInstall);
    fs.writeFileSync(packageStamp(), `${new Date().toISOString()}\n`);
  }

  const frontendDist = path.join(FRONTEND_DIR, 'dist', 'index.html');
  if (!productionInstall && fs.existsSync(path.join(FRONTEND_DIR, 'package.json'))) {
    npmInstall('frontend', false);
  } else if (!fs.existsSync(frontendDist)) {
    npmInstall('frontend', false);
  } else {
    console.log('Using existing frontend/dist; skipping frontend package install.');
  }

  generatePrisma();
  reclaimHostedDisk();
}

main();

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { config, ensureStorageDirs } from '../config.js';

ensureStorageDirs();

const stamp = new Date().toISOString().replaceAll(':', '-');
const outfile = path.join(config.backupDir, `zyicy-${stamp}.sql`);

const child = spawn('pg_dump', [config.databaseUrl, '-f', outfile], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});

child.on('exit', (code) => {
  if (code === 0) {
    console.log(`Backup written to ${outfile}`);
    const uploadsCopy = path.join(config.backupDir, `uploads-${stamp}`);
    fs.cpSync(config.uploadDir, uploadsCopy, { recursive: true });
    console.log(`Upload copy written to ${uploadsCopy}`);
  } else {
    console.error('pg_dump failed. Confirm PostgreSQL client tools are installed and DATABASE_URL is reachable.');
    process.exit(code ?? 1);
  }
});

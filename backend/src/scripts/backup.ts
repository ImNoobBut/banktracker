import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { config, ensureStorageDirs } from '../config.js';

ensureStorageDirs();

function parseMysqlUrl(databaseUrl: string) {
  const parsed = new URL(databaseUrl);
  return {
    host: parsed.hostname,
    port: parsed.port || '3306',
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database: parsed.pathname.replace(/^\//, ''),
  };
}

const stamp = new Date().toISOString().replaceAll(':', '-');
const outfile = path.join(config.backupDir, `zyicy-${stamp}.sql`);
const db = parseMysqlUrl(config.databaseUrl);

const child = spawn(
  'mysqldump',
  ['-h', db.host, '-P', db.port, '-u', db.user, `--result-file=${outfile}`, db.database],
  {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, MYSQL_PWD: db.password },
  },
);

child.on('exit', (code) => {
  if (code === 0) {
    console.log(`Backup written to ${outfile}`);
    const uploadsCopy = path.join(config.backupDir, `uploads-${stamp}`);
    fs.cpSync(config.uploadDir, uploadsCopy, { recursive: true });
    console.log(`Upload copy written to ${uploadsCopy}`);
  } else {
    console.error('mysqldump failed. Confirm MySQL client tools are installed and DATABASE_URL is reachable.');
    process.exit(code ?? 1);
  }
});

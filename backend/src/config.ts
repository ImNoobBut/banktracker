import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(here, '..', '..');
export const BACKEND_DIR = path.resolve(here, '..');

if (process.env.NODE_ENV === 'test') {
  dotenv.config({ path: path.join(BACKEND_DIR, '.env.test') });
} else {
  for (const candidate of [path.join(ROOT_DIR, '.env'), path.join(BACKEND_DIR, '.env')]) {
    if (fs.existsSync(candidate)) dotenv.config({ path: candidate });
  }
}

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const portFromHost = process.env.SERVER_PORT || process.env.PORT || '4000';

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: (process.env.NODE_ENV || 'development') === 'production',
  port: Number(portFromHost),
  host: '0.0.0.0',
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  timezone: process.env.APP_TIMEZONE || 'Asia/Manila',
  databaseUrl: required('DATABASE_URL', 'postgresql://postgres:admin@127.0.0.1:5433/zyicy_savings'),
  sessionSecret: required('SESSION_SECRET', 'dev-session-secret-change-in-production-32b'),
  csrfSecret: required('CSRF_SECRET', 'dev-csrf-secret-change-in-production-32bytes'),
  accountEncryptionKey: process.env.ACCOUNT_ENCRYPTION_KEY || 'dev-account-encryption-key-32ch',
  setupToken: process.env.SETUP_TOKEN || '',
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS || 12),
  cookieSecure: process.env.COOKIE_SECURE === 'true' || (process.env.APP_URL || '').startsWith('https://'),
  uploadDir: path.resolve(ROOT_DIR, process.env.UPLOAD_DIR || 'uploads'),
  backupDir: path.resolve(ROOT_DIR, process.env.BACKUP_DIR || 'backups'),
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB || 10),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASSWORD || '',
    from: process.env.SMTP_FROM || '',
  },
};

export function ensureStorageDirs() {
  fs.mkdirSync(config.uploadDir, { recursive: true });
  fs.mkdirSync(config.backupDir, { recursive: true });
}

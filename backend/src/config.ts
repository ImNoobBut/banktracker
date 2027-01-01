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

function normalizeDatabaseUrl(raw: string): string {
  let url = raw.replace(/^\uFEFF/, '').trim();
  if ((url.startsWith('"') && url.endsWith('"')) || (url.startsWith("'") && url.endsWith("'"))) {
    url = url.slice(1, -1).trim();
  }
  if (url.toLowerCase().startsWith('jdbc:')) url = url.slice(5);
  if (url.toLowerCase().startsWith('mysql2://')) url = `mysql://${url.slice('mysql2://'.length)}`;
  if (url.toLowerCase().startsWith('mariadb://')) url = `mysql://${url.slice('mariadb://'.length)}`;
  if (!url.toLowerCase().startsWith('mysql://')) return url;
  try {
    const parsed = new URL(url);
    const queryUser = parsed.searchParams.get('user');
    const queryPassword = parsed.searchParams.get('password');
    if (!parsed.username && queryUser) {
      parsed.username = queryUser;
      parsed.searchParams.delete('user');
    }
    if (!parsed.password && queryPassword) {
      parsed.password = queryPassword;
      parsed.searchParams.delete('password');
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

function withMysqlPoolParams(url: string): string {
  if (!url.startsWith('mysql://')) return url;
  const extras: string[] = [];
  if (!/[?&]connection_limit=/.test(url)) extras.push('connection_limit=3');
  if (!/[?&]pool_timeout=/.test(url)) extras.push('pool_timeout=20');
  if (!/[?&]connect_timeout=/.test(url)) extras.push('connect_timeout=15');
  if (extras.length === 0) return url;
  return `${url}${url.includes('?') ? '&' : '?'}${extras.join('&')}`;
}

const portFromHost = process.env.SERVER_PORT || process.env.PORT || '4000';
const databaseUrl = withMysqlPoolParams(
  normalizeDatabaseUrl(required('DATABASE_URL', 'mysql://root:root@127.0.0.1:3306/zyicy_savings')),
);
process.env.DATABASE_URL = databaseUrl;

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: (process.env.NODE_ENV || 'development') === 'production',
  port: Number(portFromHost),
  host: '0.0.0.0',
  appUrl: process.env.APP_URL || 'http://localhost:5173',
  timezone: process.env.APP_TIMEZONE || 'Asia/Manila',
  databaseUrl,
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

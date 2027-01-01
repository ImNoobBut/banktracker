'use strict';

function stripWrappingQuotes(value) {
  let url = String(value || '').replace(/^\uFEFF/, '').trim();
  if (
    (url.startsWith('"') && url.endsWith('"')) ||
    (url.startsWith("'") && url.endsWith("'"))
  ) {
    url = url.slice(1, -1).trim();
  }
  return url;
}

function normalizeDatabaseUrl(raw) {
  let url = stripWrappingQuotes(raw);
  if (!url) return '';

  if (url.toLowerCase().startsWith('jdbc:')) {
    url = url.slice(5);
  }
  if (url.toLowerCase().startsWith('mysql2://')) {
    url = `mysql://${url.slice('mysql2://'.length)}`;
  }
  if (url.toLowerCase().startsWith('mariadb://')) {
    url = `mysql://${url.slice('mariadb://'.length)}`;
  }

  if (!url.toLowerCase().startsWith('mysql://')) {
    return url;
  }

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

function describeDatabaseUrl(url) {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.hostname}:${parsed.port || '3306'}${parsed.pathname}`;
  } catch {
    const protocol = String(url || '').split(':')[0] || 'missing';
    return `${protocol}://...`;
  }
}

function applyDatabaseUrl(env = process.env) {
  if (!env.DATABASE_URL) return '';
  const normalized = normalizeDatabaseUrl(env.DATABASE_URL);
  env.DATABASE_URL = normalized;
  return normalized;
}

function assertMysqlDatabaseUrl(env = process.env) {
  const url = applyDatabaseUrl(env);
  if (!url) {
    console.error('Missing DATABASE_URL. Create /home/container/.env before starting.');
    process.exit(1);
  }
  if (!url.startsWith('mysql://')) {
    const protocol = url.split(':')[0] || 'unknown';
    console.error('DATABASE_URL must start with mysql://');
    console.error(`Current value starts with: ${protocol}`);
    console.error('If the NexCloud Databases tab shows jdbc:mysql://HOST:3306/DB, convert it to:');
    console.error('DATABASE_URL=mysql://USERNAME:PASSWORD@HOST:3306/DATABASE_NAME');
    console.error('URL-encode special password characters, for example @ becomes %40.');
    process.exit(1);
  }
  console.log(`Using database ${describeDatabaseUrl(url)}`);
  return url;
}

module.exports = {
  normalizeDatabaseUrl,
  describeDatabaseUrl,
  applyDatabaseUrl,
  assertMysqlDatabaseUrl,
};

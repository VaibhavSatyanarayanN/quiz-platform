import type { TlsOptions } from 'node:tls';

export interface PostgresConnectionConfig {
  url?: string;
  host?: string;
  port?: number;
  username?: string;
  password?: string;
  database?: string;
  ssl: boolean | { rejectUnauthorized: boolean };
}

export function parseBooleanEnv(value: unknown, defaultValue = false): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
    if (['false', '0', 'no', 'off'].includes(normalized)) return false;
  }
  return defaultValue;
}

export function resolvePostgresConnectionConfig(env: {
  DATABASE_URL?: string;
  DB_HOST?: string;
  DB_PORT?: number | string;
  DB_USERNAME?: string;
  DB_PASSWORD?: string;
  DB_DATABASE?: string;
  DB_SSL?: string | boolean;
  DB_SSL_REJECT_UNAUTHORIZED?: string | boolean;
}): PostgresConnectionConfig {
  const url = env.DATABASE_URL?.trim() || undefined;
  const urlRequiresSsl = Boolean(
    url && /[?&]sslmode=(require|verify-ca|verify-full)/i.test(url),
  );
  const sslEnabled = parseBooleanEnv(env.DB_SSL, false) || urlRequiresSsl;
  const rejectUnauthorized = parseBooleanEnv(
    env.DB_SSL_REJECT_UNAUTHORIZED,
    false,
  );
  const ssl = sslEnabled ? { rejectUnauthorized } : false;

  if (url) {
    return { url, ssl };
  }

  return {
    host: env.DB_HOST,
    port: Number(env.DB_PORT ?? 5432),
    username: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_DATABASE,
    ssl,
  };
}

export interface RedisConnectionConfig {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db?: number;
  tls?: TlsOptions;
}

export function resolveRedisConnectionConfig(env: {
  REDIS_URL?: string;
  REDIS_HOST?: string;
  REDIS_PORT?: number | string;
  REDIS_USERNAME?: string;
  REDIS_PASSWORD?: string;
  REDIS_TLS?: string | boolean;
}): RedisConnectionConfig {
  const rawUrl = env.REDIS_URL?.trim();
  const explicitTls = parseBooleanEnv(env.REDIS_TLS, false);

  if (rawUrl) {
    const parsed = new URL(rawUrl);
    const useTls = parsed.protocol === 'rediss:' || explicitTls;
    const dbSegment = parsed.pathname.replace(/^\//, '').trim();
    const dbNum = dbSegment ? Number(dbSegment) : undefined;

    return {
      host: parsed.hostname || 'localhost',
      port: parsed.port ? Number(parsed.port) : 6379,
      ...(parsed.username ? { username: decodeURIComponent(parsed.username) } : {}),
      ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
      ...(dbNum !== undefined && Number.isInteger(dbNum) && dbNum >= 0
        ? { db: dbNum }
        : {}),
      ...(useTls ? { tls: {} } : {}),
    };
  }

  return {
    host: env.REDIS_HOST?.trim() || 'localhost',
    port: Number(env.REDIS_PORT ?? 6379),
    ...(env.REDIS_USERNAME?.trim() ? { username: env.REDIS_USERNAME.trim() } : {}),
    ...(env.REDIS_PASSWORD ? { password: env.REDIS_PASSWORD } : {}),
    ...(explicitTls ? { tls: {} } : {}),
  };
}

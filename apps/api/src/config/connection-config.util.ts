import type { ConnectionOptions } from 'node:tls';

export interface PostgresConnectionConfig {
  url?: string;
  host?: string;
  port?: number;
  username?: string;
  password?: string;
  database?: string;
  ssl: boolean | { rejectUnauthorized: boolean };
}

function stripSurroundingQuotes(value?: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim().replace(/^["']|["']$/g, '').trim();
  return trimmed.length > 0 ? trimmed : undefined;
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

function isManagedCloudPostgresHost(hostOrUrl?: string): boolean {
  if (!hostOrUrl) return false;
  const lower = hostOrUrl.toLowerCase();
  return (
    lower.includes('.neon.tech') ||
    lower.includes('.supabase.co') ||
    lower.includes('.supabase.com') ||
    lower.includes('.render.com')
  );
}

function isManagedCloudRedisTlsHost(host?: string): boolean {
  if (!host) return false;
  const lower = host.toLowerCase();
  return lower.endsWith('.upstash.io') || lower.endsWith('.redislabs.com');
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
  const url = stripSurroundingQuotes(env.DATABASE_URL);
  const urlRequiresSsl = Boolean(
    url &&
      (/[?&]sslmode=(require|verify-ca|verify-full)/i.test(url) ||
        isManagedCloudPostgresHost(url)),
  );
  const hostRequiresSsl = isManagedCloudPostgresHost(env.DB_HOST);
  const sslEnabled =
    parseBooleanEnv(env.DB_SSL, false) || urlRequiresSsl || hostRequiresSsl;
  const rejectUnauthorized = parseBooleanEnv(
    env.DB_SSL_REJECT_UNAUTHORIZED,
    false,
  );
  const ssl = sslEnabled ? { rejectUnauthorized } : false;

  if (url) {
    return { url, ssl };
  }

  return {
    host: stripSurroundingQuotes(env.DB_HOST),
    port: Number(env.DB_PORT ?? 5432),
    username: stripSurroundingQuotes(env.DB_USERNAME),
    password: stripSurroundingQuotes(env.DB_PASSWORD),
    database: stripSurroundingQuotes(env.DB_DATABASE),
    ssl,
  };
}

export interface RedisConnectionConfig {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db?: number;
  tls?: ConnectionOptions;
}

export function resolveRedisConnectionConfig(env: {
  REDIS_URL?: string;
  REDIS_HOST?: string;
  REDIS_PORT?: number | string;
  REDIS_USERNAME?: string;
  REDIS_PASSWORD?: string;
  REDIS_TLS?: string | boolean;
}): RedisConnectionConfig {
  const rawUrl = stripSurroundingQuotes(env.REDIS_URL);
  const explicitTls = parseBooleanEnv(env.REDIS_TLS, false);

  if (rawUrl) {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname || 'localhost';
    const useTls =
      parsed.protocol === 'rediss:' ||
      explicitTls ||
      isManagedCloudRedisTlsHost(host);
    const dbSegment = parsed.pathname.replace(/^\//, '').trim();
    const dbNum = dbSegment ? Number(dbSegment) : undefined;

    return {
      host,
      port: parsed.port ? Number(parsed.port) : 6379,
      ...(parsed.username ? { username: decodeURIComponent(parsed.username) } : {}),
      ...(parsed.password ? { password: decodeURIComponent(parsed.password) } : {}),
      ...(dbNum !== undefined && Number.isInteger(dbNum) && dbNum >= 0
        ? { db: dbNum }
        : {}),
      ...(useTls ? { tls: { servername: host } } : {}),
    };
  }

  const host = stripSurroundingQuotes(env.REDIS_HOST) || 'localhost';
  const useTls = explicitTls || isManagedCloudRedisTlsHost(host);

  return {
    host,
    port: Number(env.REDIS_PORT ?? 6379),
    ...(env.REDIS_USERNAME?.trim() ? { username: env.REDIS_USERNAME.trim() } : {}),
    ...(env.REDIS_PASSWORD ? { password: env.REDIS_PASSWORD } : {}),
    ...(useTls ? { tls: { servername: host } } : {}),
  };
}

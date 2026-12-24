import { config } from 'dotenv';
import { resolve } from 'path';
import { DataSource } from 'typeorm';
import { resolvePostgresConnectionConfig } from '../../config/connection-config.util.js';

config({
  path: resolve(process.cwd(), '.env'),
});

function getEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());
const conn = resolvePostgresConnectionConfig({
  DATABASE_URL: process.env.DATABASE_URL,
  DB_HOST: hasDatabaseUrl ? undefined : getEnv('DB_HOST'),
  DB_PORT: hasDatabaseUrl ? undefined : getEnv('DB_PORT'),
  DB_USERNAME: hasDatabaseUrl ? undefined : getEnv('DB_USERNAME'),
  DB_PASSWORD: hasDatabaseUrl ? undefined : getEnv('DB_PASSWORD'),
  DB_DATABASE: hasDatabaseUrl ? undefined : getEnv('DB_DATABASE'),
  DB_SSL: process.env.DB_SSL,
  DB_SSL_REJECT_UNAUTHORIZED: process.env.DB_SSL_REJECT_UNAUTHORIZED,
});

const isCompiledRuntime = import.meta.url.endsWith('.js');

export default new DataSource({
  type: 'postgres',
  ...(conn.url
    ? { url: conn.url }
    : {
        host: conn.host,
        port: conn.port,
        username: conn.username,
        password: conn.password,
        database: conn.database,
      }),
  ssl: conn.ssl,
  entities: [isCompiledRuntime ? 'dist/**/*.entity.js' : 'src/**/*.entity.ts'],
  migrations: [
    isCompiledRuntime
      ? 'dist/infrastructure/database/migrations/*.js'
      : 'src/infrastructure/database/migrations/*.ts',
  ],
  synchronize: false,
});

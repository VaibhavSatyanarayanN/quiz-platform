import { parseBooleanEnv } from './connection-config.util.js';

export interface EnvironmentVariables {
  NODE_ENV: string;
  PORT: number;
  DATABASE_URL?: string;
  DB_HOST: string;
  DB_PORT: number;
  DB_USERNAME: string;
  DB_PASSWORD: string;
  DB_DATABASE: string;
  DB_SSL: boolean;
  DB_SSL_REJECT_UNAUTHORIZED: boolean;
  JWT_ACCESS_SECRET: string;
  REDIS_URL?: string;
  REDIS_HOST: string;
  REDIS_PORT: number;
  REDIS_USERNAME?: string;
  REDIS_PASSWORD?: string;
  REDIS_TLS: boolean;
  AI_SERVICE_URL: string;
  AI_INTERNAL_API_KEY?: string;
  CORS_ORIGIN?: string;
  TRUST_PROXY: boolean;
  ALLOW_SANDBOX_BILLING: boolean;
  AUTH_RATE_LIMIT_TTL_SECONDS?: number;
  AUTH_RATE_LIMIT_MAX?: number;
  WHATSAPP_CLOUD_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  WHATSAPP_WEBHOOK_URL?: string;
  APP_PUBLIC_URL?: string;
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  EMAIL_WEBHOOK_URL?: string;
  RAZORPAY_KEY_ID?: string;
  RAZORPAY_KEY_SECRET?: string;
  RAZORPAY_WEBHOOK_SECRET?: string;
  RAZORPAY_PLAN_STARTER_ID?: string;
  RAZORPAY_PLAN_INSTITUTE_ID?: string;
  RAZORPAY_PLAN_PRO_ID?: string;
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const errors: string[] = [];

  const hasDatabaseUrl =
    typeof config['DATABASE_URL'] === 'string' &&
    config['DATABASE_URL'].trim().length > 0;
  const hasRedisUrl =
    typeof config['REDIS_URL'] === 'string' &&
    config['REDIS_URL'].trim().length > 0;

  const requiredStrings: string[] = ['JWT_ACCESS_SECRET'];
  if (!hasDatabaseUrl) {
    requiredStrings.unshift('DB_HOST', 'DB_USERNAME', 'DB_PASSWORD', 'DB_DATABASE');
  }
  if (!hasRedisUrl) {
    requiredStrings.push('REDIS_HOST');
  }

  for (const key of requiredStrings) {
    const val = config[key];
    if (typeof val !== 'string' || val.trim().length === 0) {
      errors.push(`Missing or empty required environment variable: ${key}`);
    }
  }

  const dbPort = Number(config['DB_PORT'] ?? 5432);
  if (!hasDatabaseUrl && (!Number.isInteger(dbPort) || dbPort < 1 || dbPort > 65535)) {
    errors.push(
      `DB_PORT must be a valid port number between 1 and 65535, received: ${config['DB_PORT']}`,
    );
  }

  const redisPort = Number(config['REDIS_PORT'] ?? 6379);
  if (!hasRedisUrl && (!Number.isInteger(redisPort) || redisPort < 1 || redisPort > 65535)) {
    errors.push(
      `REDIS_PORT must be a valid port number between 1 and 65535, received: ${config['REDIS_PORT']}`,
    );
  }

  const appPort = Number(config['PORT'] ?? 3000);
  if (!Number.isInteger(appPort) || appPort < 1 || appPort > 65535) {
    errors.push(
      `PORT must be a valid port number between 1 and 65535, received: ${config['PORT']}`,
    );
  }

  const jwtSecret = String(config['JWT_ACCESS_SECRET'] ?? '');
  if (jwtSecret.length > 0 && jwtSecret.length < 16) {
    errors.push(`JWT_ACCESS_SECRET must be at least 16 characters long for security`);
  }

  if (errors.length > 0) {
    throw new Error(
      `\n=======================================================\n` +
      `[Startup Configuration Error] Invalid Environment Setup:\n` +
      errors.map((e) => `  - ${e}`).join('\n') +
      `\n=======================================================\n`,
    );
  }

  return {
    NODE_ENV: String(config['NODE_ENV'] ?? 'development'),
    PORT: appPort,
    DATABASE_URL: hasDatabaseUrl ? String(config['DATABASE_URL']).trim() : undefined,
    DB_HOST: String(config['DB_HOST'] ?? ''),
    DB_PORT: dbPort,
    DB_USERNAME: String(config['DB_USERNAME'] ?? ''),
    DB_PASSWORD: String(config['DB_PASSWORD'] ?? ''),
    DB_DATABASE: String(config['DB_DATABASE'] ?? ''),
    DB_SSL: parseBooleanEnv(config['DB_SSL'], false),
    DB_SSL_REJECT_UNAUTHORIZED: parseBooleanEnv(config['DB_SSL_REJECT_UNAUTHORIZED'], false),
    JWT_ACCESS_SECRET: jwtSecret,
    REDIS_URL: hasRedisUrl ? String(config['REDIS_URL']).trim() : undefined,
    REDIS_HOST: String(config['REDIS_HOST'] ?? ''),
    REDIS_PORT: redisPort,
    REDIS_USERNAME: config['REDIS_USERNAME'] ? String(config['REDIS_USERNAME']) : undefined,
    REDIS_PASSWORD: config['REDIS_PASSWORD'] ? String(config['REDIS_PASSWORD']) : undefined,
    REDIS_TLS: parseBooleanEnv(config['REDIS_TLS'], false),
    AI_SERVICE_URL: String(config['AI_SERVICE_URL'] ?? 'http://127.0.0.1:8000'),
    AI_INTERNAL_API_KEY: config['AI_INTERNAL_API_KEY']
      ? String(config['AI_INTERNAL_API_KEY']).trim()
      : undefined,
    CORS_ORIGIN: config['CORS_ORIGIN'] ? String(config['CORS_ORIGIN']) : undefined,
    TRUST_PROXY: parseBooleanEnv(
      config['TRUST_PROXY'],
      String(config['NODE_ENV'] ?? 'development') === 'production',
    ),
    ALLOW_SANDBOX_BILLING: parseBooleanEnv(config['ALLOW_SANDBOX_BILLING'], false),
    AUTH_RATE_LIMIT_TTL_SECONDS: config['AUTH_RATE_LIMIT_TTL_SECONDS']
      ? Number(config['AUTH_RATE_LIMIT_TTL_SECONDS'])
      : 60,
    AUTH_RATE_LIMIT_MAX: config['AUTH_RATE_LIMIT_MAX']
      ? Number(config['AUTH_RATE_LIMIT_MAX'])
      : 10,
    WHATSAPP_CLOUD_TOKEN: config['WHATSAPP_CLOUD_TOKEN']
      ? String(config['WHATSAPP_CLOUD_TOKEN'])
      : undefined,
    WHATSAPP_PHONE_NUMBER_ID: config['WHATSAPP_PHONE_NUMBER_ID']
      ? String(config['WHATSAPP_PHONE_NUMBER_ID'])
      : undefined,
    WHATSAPP_WEBHOOK_URL: config['WHATSAPP_WEBHOOK_URL']
      ? String(config['WHATSAPP_WEBHOOK_URL'])
      : undefined,
    APP_PUBLIC_URL: config['APP_PUBLIC_URL']
      ? String(config['APP_PUBLIC_URL'])
      : undefined,
    RESEND_API_KEY: config['RESEND_API_KEY']
      ? String(config['RESEND_API_KEY']).trim()
      : undefined,
    EMAIL_FROM: config['EMAIL_FROM']
      ? String(config['EMAIL_FROM']).trim()
      : undefined,
    EMAIL_WEBHOOK_URL: config['EMAIL_WEBHOOK_URL']
      ? String(config['EMAIL_WEBHOOK_URL']).trim()
      : undefined,
    RAZORPAY_KEY_ID: config['RAZORPAY_KEY_ID']
      ? String(config['RAZORPAY_KEY_ID'])
      : undefined,
    RAZORPAY_KEY_SECRET: config['RAZORPAY_KEY_SECRET']
      ? String(config['RAZORPAY_KEY_SECRET'])
      : undefined,
    RAZORPAY_WEBHOOK_SECRET: config['RAZORPAY_WEBHOOK_SECRET']
      ? String(config['RAZORPAY_WEBHOOK_SECRET'])
      : undefined,
    RAZORPAY_PLAN_STARTER_ID: config['RAZORPAY_PLAN_STARTER_ID']
      ? String(config['RAZORPAY_PLAN_STARTER_ID'])
      : undefined,
    RAZORPAY_PLAN_INSTITUTE_ID: config['RAZORPAY_PLAN_INSTITUTE_ID']
      ? String(config['RAZORPAY_PLAN_INSTITUTE_ID'])
      : undefined,
    RAZORPAY_PLAN_PRO_ID: config['RAZORPAY_PLAN_PRO_ID']
      ? String(config['RAZORPAY_PLAN_PRO_ID'])
      : undefined,
  };
}

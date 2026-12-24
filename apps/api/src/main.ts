import { NestFactory } from '@nestjs/core';
import { Logger } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common/pipes/index.js';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module.js';
import { parseBooleanEnv } from './config/connection-config.util.js';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule, { rawBody: true });

  const isProduction = process.env.NODE_ENV === 'production';
  const trustProxy = parseBooleanEnv(process.env.TRUST_PROXY, isProduction);
  const httpServer = app.getHttpAdapter().getInstance();

  if (typeof httpServer?.disable === 'function') {
    httpServer.disable('x-powered-by');
  }
  if (trustProxy && typeof httpServer?.set === 'function') {
    httpServer.set('trust proxy', 1);
  }

  // Production HTTP security headers (equivalent to core Helmet protections)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (isProduction) {
      res.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains',
      );
    }
    next();
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const corsOrigins = process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',')
        .map((o) => o.trim())
        .filter(Boolean)
    : ['http://localhost:5173', 'http://127.0.0.1:5173'];

  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  app.enableShutdownHooks();

  const port = Number(process.env.PORT ?? 3000);
  await app.listen(port);
  logger.log(`Inquizia AI API listening on port ${port} (${process.env.NODE_ENV ?? 'development'})`);
}
await bootstrap();

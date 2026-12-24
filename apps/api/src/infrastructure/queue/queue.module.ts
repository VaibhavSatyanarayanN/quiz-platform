import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bullmq';
import { resolveRedisConnectionConfig } from '../../config/connection-config.util.js';

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        connection: {
          ...resolveRedisConnectionConfig({
            REDIS_URL: configService.get<string>('REDIS_URL'),
            REDIS_HOST: configService.get<string>('REDIS_HOST', 'localhost'),
            REDIS_PORT: configService.get<number>('REDIS_PORT', 6379),
            REDIS_USERNAME: configService.get<string>('REDIS_USERNAME'),
            REDIS_PASSWORD: configService.get<string>('REDIS_PASSWORD'),
            REDIS_TLS: configService.get<boolean>('REDIS_TLS'),
          }),
          maxRetriesPerRequest: null,
          enableReadyCheck: false,
          keepAlive: 10000,
          connectTimeout: 15000,
          family: 0,
          retryStrategy: (times: number) => Math.min(times * 500, 10000),
        },
      }),
    }),
  ],
  exports: [BullModule],
})
export class QueueModule {}

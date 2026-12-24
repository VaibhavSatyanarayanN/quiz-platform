import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { resolvePostgresConnectionConfig } from '../../config/connection-config.util.js';

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const conn = resolvePostgresConnectionConfig({
          DATABASE_URL: configService.get<string>('DATABASE_URL'),
          DB_HOST: configService.get<string>('DB_HOST'),
          DB_PORT: configService.get<number>('DB_PORT'),
          DB_USERNAME: configService.get<string>('DB_USERNAME'),
          DB_PASSWORD: configService.get<string>('DB_PASSWORD'),
          DB_DATABASE: configService.get<string>('DB_DATABASE'),
          DB_SSL: configService.get<boolean>('DB_SSL'),
          DB_SSL_REJECT_UNAUTHORIZED: configService.get<boolean>(
            'DB_SSL_REJECT_UNAUTHORIZED',
          ),
        });

        return {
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
          extra: {
            max: 10,
            idleTimeoutMillis: 20000,
            connectionTimeoutMillis: 15000,
            keepAlive: true,
            keepAliveInitialDelayMillis: 10000,
          },
          autoLoadEntities: true,
          synchronize: false,
        };
      },
    }),
  ],
})
export class DatabaseModule {}

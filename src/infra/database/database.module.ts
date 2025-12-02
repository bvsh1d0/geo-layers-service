import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Env } from '@/config/env';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService<Env, true>) => {
        const databaseUrl = configService.get('DATABASE_URL', { infer: true });

        // If DATABASE_URL is provided (Railway), use it
        if (databaseUrl) {
          return {
            type: 'postgres',
            url: databaseUrl,
            ...(configService.get('DB_SSL', { infer: true })
              ? { ssl: { rejectUnauthorized: false } }
              : {}),
            entities: [__dirname + '/../../**/*.entity{.ts,.js}'],
            migrations: [__dirname + '/../../database/migrations/*{.ts,.js}'],
            synchronize: false,
            logging:
              configService.get('NODE_ENV', { infer: true }) === 'development',
          };
        }

        // Otherwise use individual config (local development)
        return {
          type: 'postgres',
          host: configService.get('DB_HOST', { infer: true }),
          port: configService.get('DB_PORT', { infer: true }),
          username: configService.get('DB_USERNAME', { infer: true }),
          password: configService.get('DB_PASSWORD', { infer: true }),
          database: configService.get('DB_NAME', { infer: true }),
          // ssl: configService.get('DB_SSL', { infer: true })
          //   ? { rejectUnauthorized: false }
          //   : false,
          ...(configService.get('DB_SSL', { infer: true })
            ? { ssl: { rejectUnauthorized: false } }
            : {}),
          entities: [__dirname + '/../../**/*.entity{.ts,.js}'],
          migrations: [__dirname + '/../../database/migrations/*{.ts,.js}'],
          synchronize: false,
          logging:
            configService.get('NODE_ENV', { infer: true }) === 'development',
          extra: {
            max: 10,
            connectionTimeoutMillis: 10000,
            idleTimeoutMillis: 30000,
          },
        };
      },
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}

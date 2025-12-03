import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { envSchema } from './config/env';
import { DatabaseModule } from './infra/database/database.module';
import { CacheModule } from './infra/cache/cache.module';
import { HttpModule } from './infra/http/http.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { GeoJsonModule } from './modules/geojson/geojson.module';
import { RasterModule } from './modules/raster/raster.module';
import { StreamsModule } from './modules/streams/streams.module';
import { TimeseriesModule } from './modules/timeseries/timeseries.module';
import { ImageryModule } from './modules/imagery/imagery.module';
import { SnapshotsModule } from './modules/snapshots/snapshots.module';
import { SchedulerModule } from './modules/scheduler/scheduler.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { ApiKeyGuard } from './common/guards/api-key.guard';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (env) => envSchema.parse(env),
      envFilePath: ['.env.local', '.env'],
    }),

    // Rate limiting
    ThrottlerModule.forRoot([
      {
        name: 'short',
        ttl: 1000,
        limit: 10,
      },
      {
        name: 'medium',
        ttl: 60000,
        limit: 60,
      },
      {
        name: 'long',
        ttl: 3600000,
        limit: 1000,
      },
    ]),

    // Infrastructure
    DatabaseModule,
    CacheModule,
    HttpModule,

    // Modules - Data by Type
    GeoJsonModule,     // Point/polygon data
    RasterModule,      // WMS satellite imagery
    StreamsModule,     // WebSocket streams (AIS)
    TimeseriesModule,  // Forecasts & historical
    ImageryModule,     // Street-level imagery

    // Core Modules
    AuthModule,
    HealthModule,
    SnapshotsModule,
    SchedulerModule,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    // {
    //   provide: APP_GUARD,
    //   useClass: ApiKeyGuard,
    // },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}

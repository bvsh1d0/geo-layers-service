import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { envSchema } from './config/env';
import { DatabaseModule } from './infra/database/database.module';
import { CacheModule } from './infra/cache/cache.module';
import { HttpModule } from './infra/http/http.module';
import { ProcessingModule } from './infra/processing/processing.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { GeoJsonModule } from './modules/geojson/geojson.module';
import { RasterModule } from './modules/raster/raster.module';
import { StreamsModule } from './modules/streams/streams.module';
import { TimeseriesModule } from './modules/timeseries/timeseries.module';
import { ImageryModule } from './modules/imagery/imagery.module';
import { EarthEngineModule } from './modules/earthengine/earthengine.module';
import { TilesModule } from './modules/tiles/tiles.module';
import { DatabaseGeoModule } from './modules/database-geo/database-geo.module';
import { VectorTilesModule } from './modules/vector-tiles/vector-tiles.module';
import { SnapshotsModule } from './modules/snapshots/snapshots.module';
import { SchedulerModule } from './modules/scheduler/scheduler.module';
import { OgcModule } from './modules/ogc/ogc.module';
import { GribModule } from './modules/grib/grib.module';
import { OsmModule } from './modules/osm/osm.module';
import { FeaturesModule } from './modules/features/features.module';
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
    ProcessingModule,

    // Modules - Data by Type
    GeoJsonModule,       // Point/polygon data
    RasterModule,        // WMS satellite imagery
    StreamsModule,       // WebSocket streams (AIS)
    TimeseriesModule,    // Forecasts & historical
    ImageryModule,       // Street-level imagery
    EarthEngineModule,   // Google Earth Engine (SBTN, RADD, GLAD, DIST, JAXA)
    TilesModule,         // PMTiles generation
    DatabaseGeoModule,   // Database geo features (hydrosheds, soils)
    VectorTilesModule,   // MVT vector tiles (hydrosheds, soils)
    GribModule,          // GRIB2 format data (NOAA GFS)
    OsmModule,           // OpenStreetMap data (Overpass API)
    FeaturesModule,      // Database-backed features (query persisted snapshots)

    // Core Modules
    AuthModule,
    HealthModule,
    SnapshotsModule,
    SchedulerModule,

    // OGC API compliance
    OgcModule,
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

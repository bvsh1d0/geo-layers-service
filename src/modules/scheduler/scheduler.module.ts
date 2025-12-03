import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GeoJsonModule } from '../geojson/geojson.module';
import { SnapshotsModule } from '../snapshots/snapshots.module';
import { RasterModule } from '../raster/raster.module';
import { TimeseriesModule } from '../timeseries/timeseries.module';
import { ExternalLayerSource } from '../snapshots/entities/external-layer-source.entity';
import { DailySnapshotScheduler } from './schedulers/daily-snapshot.scheduler';
import { RasterSnapshotScheduler } from './schedulers/raster-snapshot.scheduler';
import { WeatherSnapshotScheduler } from './schedulers/weather-snapshot.scheduler';
import { SchedulerController } from './scheduler.controller';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([ExternalLayerSource]),
    GeoJsonModule,
    SnapshotsModule,
    RasterModule,
    TimeseriesModule,
  ],
  controllers: [SchedulerController],
  providers: [DailySnapshotScheduler, RasterSnapshotScheduler, WeatherSnapshotScheduler],
  exports: [DailySnapshotScheduler, RasterSnapshotScheduler, WeatherSnapshotScheduler],
})
export class SchedulerModule {}

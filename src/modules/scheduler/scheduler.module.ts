import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GeoJsonModule } from '../geojson/geojson.module';
import { SnapshotsModule } from '../snapshots/snapshots.module';
import { ExternalLayerSource } from '../snapshots/entities/external-layer-source.entity';
import { DailySnapshotTask } from './tasks/daily-snapshot.task';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([ExternalLayerSource]),
    GeoJsonModule,
    SnapshotsModule,
  ],
  providers: [DailySnapshotTask],
})
export class SchedulerModule {}

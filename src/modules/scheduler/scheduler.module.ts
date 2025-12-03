import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { GeoJsonModule } from '../geojson/geojson.module';
import { SnapshotsModule } from '../snapshots/snapshots.module';
import { DailySnapshotTask } from './tasks/daily-snapshot.task';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    GeoJsonModule,
    SnapshotsModule,
  ],
  providers: [DailySnapshotTask],
})
export class SchedulerModule {}

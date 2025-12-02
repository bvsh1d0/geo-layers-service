import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { LayersModule } from '../layers/layers.module';
import { SnapshotsModule } from '../snapshots/snapshots.module';
import { DailySnapshotTask } from './tasks/daily-snapshot.task';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    LayersModule,
    SnapshotsModule,
  ],
  providers: [DailySnapshotTask],
})
export class SchedulerModule {}

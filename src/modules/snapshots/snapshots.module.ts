import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExternalLayerSource } from './entities/external-layer-source.entity';
import { RawSnapshot } from './entities/raw-snapshot.entity';
import { GeoFeature } from './entities/geo-feature.entity';
import { DailyAggregate } from './entities/daily-aggregate.entity';
import { SnapshotStorageService } from './services/snapshot-storage.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ExternalLayerSource,
      RawSnapshot,
      GeoFeature,
      DailyAggregate,
    ]),
  ],
  providers: [SnapshotStorageService],
  exports: [SnapshotStorageService, TypeOrmModule],
})
export class SnapshotsModule {}

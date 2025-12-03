import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FeaturesController } from './features.controller';
import { GeoFeaturesQueryService } from './services';
import { GeoFeature } from '@/modules/snapshots/entities/geo-feature.entity';
import { ExternalLayerSource } from '@/modules/snapshots/entities/external-layer-source.entity';
import { DailyAggregate } from '@/modules/snapshots/entities/daily-aggregate.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([GeoFeature, ExternalLayerSource, DailyAggregate]),
  ],
  controllers: [FeaturesController],
  providers: [GeoFeaturesQueryService],
  exports: [GeoFeaturesQueryService],
})
export class FeaturesModule {}

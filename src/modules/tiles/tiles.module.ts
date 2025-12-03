import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { TilesController } from './tiles.controller';
import { PmtilesGeneratorService } from './services/pmtiles-generator.service';
import { TilesScheduler } from './schedulers/tiles.scheduler';
import { GeoJsonModule } from '../geojson/geojson.module';
import { CacheModule } from '@/infra/cache/cache.module';

@Module({
  imports: [GeoJsonModule, CacheModule, ScheduleModule],
  controllers: [TilesController],
  providers: [PmtilesGeneratorService, TilesScheduler],
  exports: [PmtilesGeneratorService],
})
export class TilesModule {}

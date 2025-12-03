import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DatabaseGeoController } from './database-geo.controller';
import { HydroshedsService, SoilsService } from './services';
import {
  Hydroshed,
  HydroshedForestHistory,
  Soil,
  SoilForestHistory,
} from './entities';
import { CacheModule } from '@/infra/cache/cache.module';

const entities = [
  Hydroshed,
  HydroshedForestHistory,
  Soil,
  SoilForestHistory,
];

@Module({
  imports: [
    TypeOrmModule.forFeature(entities),
    CacheModule,
  ],
  controllers: [DatabaseGeoController],
  providers: [HydroshedsService, SoilsService],
  exports: [HydroshedsService, SoilsService],
})
export class DatabaseGeoModule {}

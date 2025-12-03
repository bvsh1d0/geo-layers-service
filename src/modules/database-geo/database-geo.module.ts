import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DatabaseGeoController } from './database-geo.controller';
import {
  HydroshedsService,
  SoilsService,
  PropertiesService,
  RestorationAreasService,
} from './services';
import { Hydroshed, Soil, Property, RestorationArea } from './entities';
import { CacheModule } from '@/infra/cache/cache.module';

const entities = [Hydroshed, Soil, Property, RestorationArea];

@Module({
  imports: [TypeOrmModule.forFeature(entities), CacheModule],
  controllers: [DatabaseGeoController],
  providers: [
    HydroshedsService,
    SoilsService,
    PropertiesService,
    RestorationAreasService,
  ],
  exports: [
    HydroshedsService,
    SoilsService,
    PropertiesService,
    RestorationAreasService,
  ],
})
export class DatabaseGeoModule {}

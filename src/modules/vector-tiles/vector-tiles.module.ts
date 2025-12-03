import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { VectorTilesController } from './vector-tiles.controller';
import { VectorTilesService } from './vector-tiles.service';
import {
  Hydroshed,
  Soil,
} from '../database-geo/entities';
import { CacheModule } from '@/infra/cache/cache.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Hydroshed, Soil]),
    CacheModule,
  ],
  controllers: [VectorTilesController],
  providers: [VectorTilesService],
  exports: [VectorTilesService],
})
export class VectorTilesModule {}

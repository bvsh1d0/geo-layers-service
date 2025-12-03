import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpModule } from '@/infra/http/http.module';
import { RasterController } from './raster.controller';
import {
  EumetsatMumiProvider,
  EumetsatMtgProvider,
  NoaaNesdisProvider,
  NoaaNcepProvider,
} from './providers';
import { RasterSnapshot } from './entities/raster-snapshot.entity';
import { RasterArchiveService } from './services/raster-archive.service';

const rasterProviders = [
  EumetsatMumiProvider,
  EumetsatMtgProvider,
  NoaaNesdisProvider,
  NoaaNcepProvider,
];

@Module({
  imports: [
    HttpModule,
    TypeOrmModule.forFeature([RasterSnapshot]),
  ],
  controllers: [RasterController],
  providers: [...rasterProviders, RasterArchiveService],
  exports: [...rasterProviders, RasterArchiveService],
})
export class RasterModule {}

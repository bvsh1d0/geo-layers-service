import { Module } from '@nestjs/common';
import { HttpModule } from '@/infra/http/http.module';
import { RasterController } from './raster.controller';
import {
  EumetsatMumiProvider,
  EumetsatMtgProvider,
  NoaaNesdisProvider,
} from './providers';

const providers = [
  EumetsatMumiProvider,
  EumetsatMtgProvider,
  NoaaNesdisProvider,
];

@Module({
  imports: [HttpModule],
  controllers: [RasterController],
  providers,
  exports: providers,
})
export class RasterModule {}

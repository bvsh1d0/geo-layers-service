import { Module } from '@nestjs/common';
import { HttpModule } from '@/infra/http/http.module';
import { TimeseriesController } from './timeseries.controller';
import {
  OpenMeteoArchiveProvider,
  OpenMeteoMarineProvider,
} from './providers';

const providers = [
  OpenMeteoArchiveProvider,
  OpenMeteoMarineProvider,
];

@Module({
  imports: [HttpModule],
  controllers: [TimeseriesController],
  providers,
  exports: providers,
})
export class TimeseriesModule {}

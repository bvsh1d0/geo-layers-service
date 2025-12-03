import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { HttpModule } from '@/infra/http/http.module';
import { TimeseriesController } from './timeseries.controller';
import {
  OpenMeteoArchiveProvider,
  OpenMeteoMarineProvider,
} from './providers';
import { MonitoredLocation, WeatherCache } from './entities';
import { WeatherCacheService } from './services/weather-cache.service';

const timeseriesProviders = [
  OpenMeteoArchiveProvider,
  OpenMeteoMarineProvider,
];

@Module({
  imports: [
    HttpModule,
    TypeOrmModule.forFeature([MonitoredLocation, WeatherCache]),
  ],
  controllers: [TimeseriesController],
  providers: [...timeseriesProviders, WeatherCacheService],
  exports: [...timeseriesProviders, WeatherCacheService],
})
export class TimeseriesModule {}

import { Module } from '@nestjs/common';
import { HttpModule } from '@/infra/http/http.module';
import { LayersController } from './layers.controller';
import {
  VolcanoesProvider,
  ActiveVolcanoesProvider,
  EarthquakesProvider,
  ActiveStormsProvider,
  RecentStormsProvider,
  BuoysRecentProvider,
  BuoysLatestProvider,
  NWSWeatherStationsProvider,
  AZOSWeatherNetworkProvider,
  GlobalFlightsProvider,
  LiveFlightsProvider,
  FlightScheduleProvider,
} from './providers';

@Module({
  imports: [HttpModule],
  controllers: [LayersController],
  providers: [
    VolcanoesProvider,
    ActiveVolcanoesProvider,
    EarthquakesProvider,
    ActiveStormsProvider,
    RecentStormsProvider,
    BuoysRecentProvider,
    BuoysLatestProvider,
    NWSWeatherStationsProvider,
    AZOSWeatherNetworkProvider,
    GlobalFlightsProvider,
    LiveFlightsProvider,
    FlightScheduleProvider,
  ],
  exports: [
    VolcanoesProvider,
    ActiveVolcanoesProvider,
    EarthquakesProvider,
    ActiveStormsProvider,
    RecentStormsProvider,
    BuoysRecentProvider,
    BuoysLatestProvider,
    NWSWeatherStationsProvider,
    AZOSWeatherNetworkProvider,
    GlobalFlightsProvider,
    LiveFlightsProvider,
    FlightScheduleProvider,
  ],
})
export class LayersModule {}

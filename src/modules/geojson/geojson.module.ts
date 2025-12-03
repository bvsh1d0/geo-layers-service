import { Module } from '@nestjs/common';
import { HttpModule } from '@/infra/http/http.module';
import { GeoJsonController } from './geojson.controller';
import {
  VolcanoesProvider,
  ActiveVolcanoesProvider,
  EarthquakesProvider,
  WildfiresProvider,
  ActiveStormsProvider,
  RecentStormsProvider,
  BuoysRecentProvider,
  BuoysLatestProvider,
  NWSWeatherStationsProvider,
  AZOSWeatherNetworkProvider,
  Wis2StationsProvider,
  GlobalFlightsProvider,
  LiveFlightsProvider,
  FlightScheduleProvider,
} from './providers';

const providers = [
  VolcanoesProvider,
  ActiveVolcanoesProvider,
  EarthquakesProvider,
  WildfiresProvider,
  ActiveStormsProvider,
  RecentStormsProvider,
  BuoysRecentProvider,
  BuoysLatestProvider,
  NWSWeatherStationsProvider,
  AZOSWeatherNetworkProvider,
  Wis2StationsProvider,
  GlobalFlightsProvider,
  LiveFlightsProvider,
  FlightScheduleProvider,
];

@Module({
  imports: [HttpModule],
  controllers: [GeoJsonController],
  providers,
  exports: providers,
})
export class GeoJsonModule {}

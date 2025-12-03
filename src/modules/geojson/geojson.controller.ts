import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import {
  GetEarthquakesQueryDto,
  GetWildfiresQueryDto,
  GetWis2StationsQueryDto,
  GetGlobalFlightsQueryDto,
  GetLiveFlightsQueryDto,
  GetFlightScheduleQueryDto,
} from './dto';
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

@ApiTags('geojson')
@Controller('geojson')
export class GeoJsonController {
  constructor(
    private readonly volcanoesProvider: VolcanoesProvider,
    private readonly activeVolcanoesProvider: ActiveVolcanoesProvider,
    private readonly earthquakesProvider: EarthquakesProvider,
    private readonly wildfiresProvider: WildfiresProvider,
    private readonly activeStormsProvider: ActiveStormsProvider,
    private readonly recentStormsProvider: RecentStormsProvider,
    private readonly buoysRecentProvider: BuoysRecentProvider,
    private readonly buoysLatestProvider: BuoysLatestProvider,
    private readonly nwsWeatherStationsProvider: NWSWeatherStationsProvider,
    private readonly azosWeatherNetworkProvider: AZOSWeatherNetworkProvider,
    private readonly wis2StationsProvider: Wis2StationsProvider,
    private readonly globalFlightsProvider: GlobalFlightsProvider,
    private readonly liveFlightsProvider: LiveFlightsProvider,
    private readonly flightScheduleProvider: FlightScheduleProvider,
  ) {}

  // ==================== DISASTERS ====================

  @Get('volcanoes')
  @ApiOperation({ summary: 'Holocene volcanoes from Smithsonian Institution' })
  async getVolcanoes() {
    return this.volcanoesProvider.execute();
  }

  @Get('volcanoes/active')
  @ApiOperation({ summary: 'Active volcanic events from GDACS' })
  async getActiveVolcanoes() {
    return this.activeVolcanoesProvider.execute();
  }

  @Get('earthquakes')
  @ApiOperation({ summary: 'Earthquakes from USGS' })
  async getEarthquakes(@Query() dto: GetEarthquakesQueryDto) {
    return this.earthquakesProvider.execute(dto);
  }

  @Get('wildfires')
  @ApiOperation({ summary: 'Active fires from NASA FIRMS' })
  async getWildfires(@Query() dto: GetWildfiresQueryDto) {
    return this.wildfiresProvider.execute(dto);
  }

  @Get('storms/active')
  @ApiOperation({ summary: 'Active hurricanes from FEMA/ArcGIS' })
  async getActiveStorms() {
    return this.activeStormsProvider.execute();
  }

  @Get('storms/recent')
  @ApiOperation({ summary: 'Recent hurricanes from FEMA/ArcGIS' })
  async getRecentStorms() {
    return this.recentStormsProvider.execute();
  }

  // ==================== WEATHER STATIONS ====================

  @Get('buoys/stations')
  @ApiOperation({ summary: 'NOAA buoy stations' })
  async getBuoysRecent() {
    return this.buoysRecentProvider.execute();
  }

  @Get('buoys/observations')
  @ApiOperation({ summary: 'Latest NOAA buoy observations' })
  async getBuoysLatest() {
    return this.buoysLatestProvider.execute();
  }

  @Get('stations/nws')
  @ApiOperation({ summary: 'NWS weather stations' })
  async getNWSWeatherStations() {
    return this.nwsWeatherStationsProvider.execute();
  }

  @Get('stations/azos')
  @ApiOperation({ summary: 'AZOS weather network from IEM' })
  async getAzosWeatherNetwork() {
    return this.azosWeatherNetworkProvider.execute();
  }

  @Get('stations/wis2')
  @ApiOperation({ summary: 'WIS2 weather stations from WMO nodes' })
  async getWis2Stations(@Query() dto: GetWis2StationsQueryDto) {
    return this.wis2StationsProvider.execute(dto);
  }

  // ==================== TRANSPORTATION ====================

  @Get('flights/global')
  @ApiOperation({ summary: 'Global flights from OpenSky Network' })
  async getGlobalFlights(@Query() dto: GetGlobalFlightsQueryDto) {
    return this.globalFlightsProvider.execute(dto);
  }

  @Get('flights/live')
  @ApiOperation({ summary: 'Live flights near location from Airplanes.live' })
  async getLiveFlights(@Query() dto: GetLiveFlightsQueryDto) {
    return this.liveFlightsProvider.execute(dto);
  }

  @Get('flights/schedule')
  @ApiOperation({ summary: 'Flight schedule by callsign from AeroDataBox' })
  async getFlightSchedule(@Query() dto: GetFlightScheduleQueryDto) {
    return this.flightScheduleProvider.execute(dto);
  }
}

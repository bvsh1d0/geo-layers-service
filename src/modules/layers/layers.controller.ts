import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { ApiKeyGuard } from '@/common/guards/api-key.guard';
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

@ApiTags('layers')
@Controller('layers')
// @UseGuards(ApiKeyGuard)
// @ApiSecurity('api-key')
export class LayersController {
  constructor(
    private readonly volcanoesProvider: VolcanoesProvider,
    private readonly activeVolcanoesProvider: ActiveVolcanoesProvider,
    private readonly earthquakesProvider: EarthquakesProvider,
    private readonly activeStormsProvider: ActiveStormsProvider,
    private readonly recentStormsProvider: RecentStormsProvider,
    private readonly buoysRecentProvider: BuoysRecentProvider,
    private readonly buoysLatestProvider: BuoysLatestProvider,
    private readonly nwsWeatherStationsProvider: NWSWeatherStationsProvider,
    private readonly azosWeatherNetworkProvider: AZOSWeatherNetworkProvider,
    private readonly globalFlightsProvider: GlobalFlightsProvider,
    private readonly liveFlightsProvider: LiveFlightsProvider,
    private readonly flightScheduleProvider: FlightScheduleProvider,
  ) {}

  @Get('volcanoes')
  @ApiOperation({
    summary: 'Get Holocene volcanoes data from Smithsonian Institution',
    description:
      'Returns GeoJSON FeatureCollection of all known Holocene volcanoes',
  })
  async getVolcanoes() {
    return this.volcanoesProvider.execute();
  }

  @Get('active-volcanoes')
  @ApiOperation({
    summary: 'Get active volcanoes data from GDACS',
    description: 'Returns volcanic activity events from the past year',
  })
  async getActiveVolcanoes() {
    return this.activeVolcanoesProvider.execute();
  }

  @Get('wildfires')
  @ApiOperation({
    summary: 'Get wildfire data from NASA FIRMS',
    description:
      'Returns active fire detections for the specified number of days',
  })
  async getWildfires(@Query() dto: GetWildfiresQueryDto) {
    // TODO: Implement wildfires provider with CSV streaming
    return {
      provider: 'wildfires',
      data: { type: 'FeatureCollection', features: [] },
      timestamp: new Date(),
      count: 0,
      metadata: {
        message:
          'Wildfires endpoint not yet implemented - requires NASA FIRMS URL',
      },
    };
  }

  @Get('storms/active')
  @ApiOperation({
    summary: 'Get active hurricanes and storms data from ArcGIS',
    description: 'Returns currently active tropical storms and hurricanes',
  })
  async getActiveStorms() {
    return this.activeStormsProvider.execute();
  }

  @Get('storms/recent')
  @ApiOperation({
    summary: 'Get recent hurricanes and storms data from ArcGIS',
    description: 'Returns recent tropical storms and hurricanes history',
  })
  async getRecentStorms() {
    return this.recentStormsProvider.execute();
  }

  @Get('earthquakes')
  @ApiOperation({
    summary: 'Get earthquake data from USGS',
    description:
      'Returns earthquakes within the specified time range and magnitude threshold',
  })
  async getEarthquakes(@Query() dto: GetEarthquakesQueryDto) {
    return this.earthquakesProvider.execute(dto);
  }

  @Get('buoys/recent')
  @ApiOperation({
    summary: 'Get buoy station data from NOAA',
    description: 'Returns list of NOAA buoy stations',
  })
  async getBuoysRecent() {
    return this.buoysRecentProvider.execute();
  }

  @Get('buoys/latest')
  @ApiOperation({
    summary: 'Get latest buoy observations from NOAA',
    description: 'Returns the most recent observations from NOAA buoys',
  })
  async getBuoysLatest() {
    return this.buoysLatestProvider.execute();
  }

  @Get('weather/nws-stations')
  @ApiOperation({
    summary: 'Get NWS weather stations',
    description: 'Returns National Weather Service observation stations',
  })
  async getNWSWeatherStations() {
    return this.nwsWeatherStationsProvider.execute();
  }

  @Get('weather/azos-network')
  @ApiOperation({
    summary: 'Get AZOS weather network stations from IEM',
    description: 'Returns Arizona Observation System weather stations',
  })
  async getAzosWeatherNetwork() {
    return this.azosWeatherNetworkProvider.execute();
  }

  @Get('stations/wis2')
  @ApiOperation({
    summary: 'Get WIS2 weather stations from multiple WMO nodes',
    description: 'Returns weather stations from the WIS2 network (paginated)',
  })
  async getWis2Stations(@Query() dto: GetWis2StationsQueryDto) {
    // TODO: Implement WIS2 multi-node provider
    return {
      provider: 'wis2_stations',
      data: { type: 'FeatureCollection', features: [] },
      timestamp: new Date(),
      count: 0,
      metadata: { message: 'WIS2 stations endpoint not yet implemented' },
    };
  }

  @Get('flights/global')
  @ApiOperation({
    summary: 'Get global flights data from OpenSky Network',
    description: 'Returns all flights within the specified bounding box',
  })
  async getGlobalFlights(@Query() dto: GetGlobalFlightsQueryDto) {
    return this.globalFlightsProvider.execute(dto);
  }

  @Get('flights/live')
  @ApiOperation({
    summary: 'Get live flights data near a location from Airplanes Live',
    description: 'Returns flights within the specified radius of a point',
  })
  async getLiveFlights(@Query() dto: GetLiveFlightsQueryDto) {
    return this.liveFlightsProvider.execute(dto);
  }

  @Get('flights/schedule')
  @ApiOperation({
    summary: 'Get flight schedule data by callsign from AeroDataBox',
    description: 'Returns schedule information for a specific flight',
  })
  async getFlightSchedule(@Query() dto: GetFlightScheduleQueryDto) {
    return this.flightScheduleProvider.execute(dto);
  }
}

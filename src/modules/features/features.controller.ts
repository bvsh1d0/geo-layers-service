import {
  Controller,
  Get,
  Param,
  Query,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { GeoFeaturesQueryService } from './services';
import {
  FeaturesQueryDto,
  StatsQueryDto,
  SAVED_PROVIDERS,
} from './dto';

@ApiTags('Features')
@Controller('features')
export class FeaturesController {
  constructor(private readonly queryService: GeoFeaturesQueryService) {}

  @Get()
  @ApiOperation({
    summary: 'List available feature providers',
    description: 'Returns list of providers that have persisted features in the database',
  })
  @ApiResponse({ status: 200, description: 'List of providers' })
  getProviders() {
    return {
      providers: SAVED_PROVIDERS,
      description: {
        'volcanoes': 'Holocene volcanoes from Smithsonian Institution',
        'active-volcanoes': 'Active volcanic events from GDACS',
        'earthquakes': 'Earthquakes from USGS (updated every 6 hours)',
        'wildfires': 'Active fires from NASA FIRMS',
        'active-storms': 'Active hurricanes from FEMA/ArcGIS',
        'recent-storms': 'Recent hurricanes from FEMA/ArcGIS',
        'buoys-recent': 'NOAA buoy stations',
        'buoys-latest': 'Latest NOAA buoy observations',
        'nws-weather-stations': 'NWS weather stations',
        'azos-weather-network': 'AZOS weather network from IEM',
        'wis2-stations': 'WIS2 weather stations from WMO',
      },
      endpoints: {
        list: 'GET /features/:provider',
        single: 'GET /features/:provider/:externalId',
        stats: 'GET /features/:provider/stats',
        info: 'GET /features/:provider/info',
      },
    };
  }

  @Get(':provider')
  @ApiOperation({
    summary: 'Get features for a provider',
    description:
      'Returns GeoJSON FeatureCollection of persisted features. ' +
      'Supports filtering by date, bbox, and pagination.',
  })
  @ApiParam({
    name: 'provider',
    enum: SAVED_PROVIDERS,
    description: 'Provider name',
  })
  @ApiResponse({ status: 200, description: 'GeoJSON FeatureCollection' })
  @ApiResponse({ status: 400, description: 'Invalid provider' })
  async getFeatures(
    @Param('provider') provider: string,
    @Query() query: FeaturesQueryDto,
  ) {
    return this.queryService.getLatestFeatures(provider, query);
  }

  @Get(':provider/info')
  @ApiOperation({
    summary: 'Get provider info and stats summary',
    description: 'Returns metadata and statistics for a provider',
  })
  @ApiParam({
    name: 'provider',
    enum: SAVED_PROVIDERS,
    description: 'Provider name',
  })
  @ApiResponse({ status: 200, description: 'Provider info' })
  async getProviderInfo(@Param('provider') provider: string) {
    return this.queryService.getProviderInfo(provider);
  }

  @Get(':provider/stats')
  @ApiOperation({
    summary: 'Get daily statistics for a provider',
    description: 'Returns aggregated daily statistics for the specified period',
  })
  @ApiParam({
    name: 'provider',
    enum: SAVED_PROVIDERS,
    description: 'Provider name',
  })
  @ApiResponse({ status: 200, description: 'Daily statistics' })
  async getStats(
    @Param('provider') provider: string,
    @Query() query: StatsQueryDto,
  ) {
    return this.queryService.getStats(provider, query);
  }

  @Get(':provider/:externalId')
  @ApiOperation({
    summary: 'Get a single feature by external ID',
    description: 'Returns a single feature with its metadata',
  })
  @ApiParam({
    name: 'provider',
    enum: SAVED_PROVIDERS,
    description: 'Provider name',
  })
  @ApiParam({
    name: 'externalId',
    description: 'External ID of the feature (e.g., USGS earthquake ID)',
  })
  @ApiResponse({ status: 200, description: 'GeoJSON Feature' })
  @ApiResponse({ status: 404, description: 'Feature not found' })
  async getFeatureById(
    @Param('provider') provider: string,
    @Param('externalId') externalId: string,
  ) {
    const feature = await this.queryService.getFeatureById(provider, externalId);

    if (!feature) {
      throw new NotFoundException(`Feature not found: ${externalId}`);
    }

    return feature;
  }
}

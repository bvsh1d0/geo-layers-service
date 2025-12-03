import { Controller, Get, Post, Query, Param, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiParam } from '@nestjs/swagger';
import { GetArchiveDto, GetMarineDto } from './dto';
import { OpenMeteoArchiveProvider, OpenMeteoMarineProvider } from './providers';
import { WeatherCacheService, CreateLocationDto } from './services/weather-cache.service';

@ApiTags('timeseries')
@Controller('timeseries')
export class TimeseriesController {
  constructor(
    private readonly archiveProvider: OpenMeteoArchiveProvider,
    private readonly marineProvider: OpenMeteoMarineProvider,
    private readonly cacheService: WeatherCacheService,
  ) {}

  // ==================== VARIABLES ====================

  @Get('variables')
  @ApiOperation({ summary: 'Get available timeseries variables' })
  async getVariables() {
    return {
      archive: this.archiveProvider.getAvailableVariables(),
      marine: this.marineProvider.getAvailableVariables(),
    };
  }

  // ==================== ARCHIVE (HISTORICAL) ====================

  @Get('archive')
  @ApiOperation({ summary: 'Get historical weather data from Open-Meteo' })
  async getArchive(@Query() dto: GetArchiveDto) {
    return this.archiveProvider.getArchiveData({
      latitude: dto.latitude,
      longitude: dto.longitude,
      startDate: dto.startDate,
      endDate: dto.endDate,
      hourly: dto.hourly,
      daily: dto.daily,
      timezone: dto.timezone,
    });
  }

  // ==================== MARINE ====================

  @Get('marine')
  @ApiOperation({ summary: 'Get marine weather forecast from Open-Meteo' })
  async getMarine(@Query() dto: GetMarineDto) {
    return this.marineProvider.getMarineData({
      latitude: dto.latitude,
      longitude: dto.longitude,
      hourly: dto.hourly,
      daily: dto.daily,
      forecastDays: dto.forecastDays,
      pastDays: dto.pastDays,
      timezone: dto.timezone,
    });
  }

  // ==================== CACHED WEATHER DATA ====================

  @Get('cached/locations')
  @ApiOperation({ summary: 'Get all monitored locations for weather caching' })
  @ApiQuery({ name: 'activeOnly', required: false, type: Boolean })
  async getLocations(@Query('activeOnly') activeOnly?: string) {
    const locations = await this.cacheService.getLocations(activeOnly !== 'false');
    return {
      count: locations.length,
      locations,
    };
  }

  @Post('cached/locations')
  @ApiOperation({ summary: 'Add a new monitored location' })
  async createLocation(@Body() dto: CreateLocationDto) {
    return this.cacheService.createLocation(dto);
  }

  @Get('cached/stats')
  @ApiOperation({ summary: 'Get weather cache statistics' })
  async getCacheStats() {
    return this.cacheService.getStats();
  }

  @Get('cached/:locationKey')
  @ApiOperation({ summary: 'Get cached weather data for a location' })
  @ApiParam({ name: 'locationKey', description: 'Location key (e.g., lat_52.5200_lon_13.4050)' })
  @ApiQuery({ name: 'startDate', required: true, description: 'Start date (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: true, description: 'End date (YYYY-MM-DD)' })
  async getCachedData(
    @Param('locationKey') locationKey: string,
    @Query('startDate') startDate: string,
    @Query('endDate') endDate: string,
  ) {
    return this.cacheService.getCachedData(locationKey, { startDate, endDate });
  }

  @Post('cached/fetch-daily')
  @ApiOperation({ summary: 'Fetch yesterday\'s weather data for all active locations' })
  async fetchDailyForAll() {
    return this.cacheService.fetchDailyForAllLocations();
  }

  @Post('cached/:locationKey/backfill')
  @ApiOperation({ summary: 'Backfill weather data for a location over a date range' })
  @ApiParam({ name: 'locationKey', description: 'Location key' })
  async backfillLocation(
    @Param('locationKey') locationKey: string,
    @Body() body: { startDate: string; endDate: string; includeHourly?: boolean },
  ) {
    return this.cacheService.backfillLocation(
      locationKey,
      new Date(body.startDate),
      new Date(body.endDate),
      body.includeHourly,
    );
  }
}

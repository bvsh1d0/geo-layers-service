import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { GetArchiveDto, GetMarineDto } from './dto';
import { OpenMeteoArchiveProvider, OpenMeteoMarineProvider } from './providers';

@ApiTags('timeseries')
@Controller('timeseries')
export class TimeseriesController {
  constructor(
    private readonly archiveProvider: OpenMeteoArchiveProvider,
    private readonly marineProvider: OpenMeteoMarineProvider,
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
}

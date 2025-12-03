import { Controller, Get, Query, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import {
  SbtnNaturalLandsProvider,
  RaddAlertsProvider,
  GladAlertsProvider,
  DistAlertsProvider,
  JaxaRainfallProvider,
} from './providers';
import { SbtnQueryDto, AlertQueryDto, DistAlertQueryDto, RainfallDataQueryDto, RainfallMapQueryDto } from './dto';

@ApiTags('Earth Engine')
@Controller('earthengine')
export class EarthEngineController {
  private readonly logger = new Logger(EarthEngineController.name);

  constructor(
    private readonly sbtnProvider: SbtnNaturalLandsProvider,
    private readonly raddProvider: RaddAlertsProvider,
    private readonly gladProvider: GladAlertsProvider,
    private readonly distProvider: DistAlertsProvider,
    private readonly jaxaProvider: JaxaRainfallProvider,
  ) {}

  @Get('sbtn')
  @ApiOperation({
    summary: 'Get SBTN Natural Lands map tiles',
    description: 'Returns tile URL for SBTN Natural Lands classification (20 land cover classes or binary)',
  })
  @ApiResponse({ status: 200, description: 'Map tile URL and legend' })
  async getSbtnMap(@Query() query: SbtnQueryDto) {
    this.logger.log(`SBTN request: binary=${query.binary}, geometry=${!!query.geometry}`);
    return this.sbtnProvider.getMapUrl({
      binary: query.binary,
      geometry: query.geometry,
    });
  }

  @Get('radd')
  @ApiOperation({
    summary: 'Get RADD deforestation alert map tiles',
    description: 'Returns tile URL for RADD (Radar for Detecting Deforestation) alerts',
  })
  @ApiResponse({ status: 200, description: 'Map tile URL and legend' })
  async getRaddAlerts(@Query() query: AlertQueryDto) {
    this.logger.log(`RADD request: confirmed=${query.confirmed}`);
    return this.raddProvider.getMapUrl({
      confirmed: query.confirmed,
      geometry: query.geometry,
    });
  }

  @Get('glad')
  @ApiOperation({
    summary: 'Get GLAD deforestation alert map tiles',
    description: 'Returns tile URL for GLAD (Global Land Analysis & Discovery) alerts',
  })
  @ApiResponse({ status: 200, description: 'Map tile URL and legend' })
  async getGladAlerts(@Query() query: AlertQueryDto) {
    this.logger.log(`GLAD request: confirmed=${query.confirmed}`);
    return this.gladProvider.getMapUrl({
      confirmed: query.confirmed,
      geometry: query.geometry,
    });
  }

  @Get('dist')
  @ApiOperation({
    summary: 'Get DIST vegetation disturbance alert map tiles',
    description: 'Returns tile URL for DIST-ALERT (HLS-based vegetation disturbance) within date range',
  })
  @ApiResponse({ status: 200, description: 'Map tile URL and legend' })
  async getDistAlerts(@Query() query: DistAlertQueryDto) {
    this.logger.log(`DIST request: ${query.startDate} to ${query.endDate}`);
    return this.distProvider.getMapUrl({
      startDate: query.startDate,
      endDate: query.endDate,
      geometry: query.geometry,
    });
  }

  @Get('rainfall/data')
  @ApiOperation({
    summary: 'Get JAXA rainfall statistics for a polygon',
    description: 'Returns total and daily precipitation data for a polygon using JAXA GPM satellite data',
  })
  @ApiResponse({ status: 200, description: 'Rainfall statistics' })
  async getRainfallData(@Query() query: RainfallDataQueryDto) {
    this.logger.log(`JAXA rainfall data request: ${query.startDate} to ${query.endDate}`);
    return this.jaxaProvider.getRainfallData({
      startDate: query.startDate,
      endDate: query.endDate,
      geometry: query.geometry,
    });
  }

  @Get('rainfall/map')
  @ApiOperation({
    summary: 'Get JAXA rainfall map tiles',
    description: 'Returns tile URL for cumulative rainfall visualization using JAXA GPM satellite data',
  })
  @ApiResponse({ status: 200, description: 'Map tile URL and legend' })
  async getRainfallMap(@Query() query: RainfallMapQueryDto) {
    this.logger.log(`JAXA rainfall map request: ${query.startDate} to ${query.endDate}`);
    return this.jaxaProvider.getMapUrl({
      startDate: query.startDate,
      endDate: query.endDate,
      geometry: query.geometry,
    });
  }

  @Get('status')
  @ApiOperation({
    summary: 'Check Earth Engine initialization status',
    description: 'Returns whether Earth Engine is properly initialized',
  })
  async getStatus() {
    // Access through one of the providers to check initialization
    try {
      const sbtnResult = await this.sbtnProvider.getMapUrl({ binary: true });
      return {
        initialized: true,
        message: 'Earth Engine is ready',
        timestamp: new Date(),
      };
    } catch (error) {
      return {
        initialized: false,
        message: error instanceof Error ? error.message : 'Earth Engine not initialized',
        timestamp: new Date(),
      };
    }
  }
}

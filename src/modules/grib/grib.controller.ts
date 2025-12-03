import { Controller, Get, Param, Query, Logger, Res, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam, ApiQuery } from '@nestjs/swagger';
import { Response } from 'express';
import { GfsFetcherProvider, GfsLevel } from './providers/gfs-fetcher.provider';
import { ProcessingService } from '@/infra/processing/processing.service';
import {
  GribQueryDto,
  GribDataResponse,
  GribPointResponse,
  GribStatusResponse,
} from './dto/grib-data.dto';

@ApiTags('GRIB')
@Controller('grib')
export class GribController {
  private readonly logger = new Logger(GribController.name);

  constructor(
    private readonly gfsFetcher: GfsFetcherProvider,
    private readonly processingService: ProcessingService,
  ) {}

  @Get('gfs/status')
  @ApiOperation({ summary: 'Get GFS GRIB2 data availability status' })
  @ApiResponse({ status: 200, type: GribStatusResponse })
  getStatus(): GribStatusResponse {
    const status = this.gfsFetcher.getStatus();
    return {
      available: status.available,
      lastUpdate: status.lastUpdate,
      levels: status.levels,
      nextUpdate: status.nextUpdate,
    };
  }

  @Get('gfs/wind/surface')
  @ApiOperation({ summary: 'Get GFS surface (10m) wind data' })
  @ApiResponse({ status: 200, type: GribDataResponse })
  @ApiQuery({ name: 'lon', required: false, description: 'Longitude for point query' })
  @ApiQuery({ name: 'lat', required: false, description: 'Latitude for point query' })
  async getSurfaceWind(
    @Query() query: GribQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<GribDataResponse | GribPointResponse> {
    return this.getWindByLevel('surface', query, res);
  }

  @Get('gfs/wind/500mb')
  @ApiOperation({ summary: 'Get GFS 500mb wind data' })
  @ApiResponse({ status: 200, type: GribDataResponse })
  async get500mbWind(
    @Query() query: GribQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<GribDataResponse | GribPointResponse> {
    return this.getWindByLevel('500mb', query, res);
  }

  @Get('gfs/wind/250mb')
  @ApiOperation({ summary: 'Get GFS 250mb (jet stream) wind data' })
  @ApiResponse({ status: 200, type: GribDataResponse })
  async get250mbWind(
    @Query() query: GribQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<GribDataResponse | GribPointResponse> {
    return this.getWindByLevel('250mb', query, res);
  }

  @Get('gfs/wind/:level/image.png')
  @ApiOperation({ summary: 'Get wind speed visualization as PNG' })
  @ApiParam({ name: 'level', enum: ['surface', '500mb', '250mb'] })
  @ApiResponse({ status: 200, description: 'PNG image' })
  async getWindImage(
    @Param('level') level: GfsLevel,
    @Res() res: Response,
  ): Promise<void> {
    const data = await this.gfsFetcher.getWindData(level);
    if (!data) {
      throw new NotFoundException(`No GFS wind data available for ${level}`);
    }

    const { speed } = this.processingService.calculateWindVectors(data.u, data.v);
    const png = await this.processingService.gridToPNG(speed, {
      width: 720,
      height: 360,
      transparent: true,
    });

    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.send(png);
  }

  @Get('gfs/wind/:level/tilejson.json')
  @ApiOperation({ summary: 'Get TileJSON for GFS wind layer' })
  @ApiParam({ name: 'level', enum: ['surface', '500mb', '250mb'] })
  @ApiResponse({ status: 200, description: 'TileJSON metadata' })
  getTileJson(@Param('level') level: GfsLevel) {
    const times = this.gfsFetcher.getTimes(level);

    return {
      tilejson: '3.0.0',
      name: `GFS Wind ${level}`,
      description: `NOAA GFS wind data at ${level} level`,
      tiles: [`/grib/gfs/wind/${level}/image.png`],
      minzoom: 0,
      maxzoom: 5,
      bounds: [-180, -90, 180, 90],
      format: 'png',
      ...(times && {
        referenceTime: times.referenceTime,
        validTime: times.validTime,
      }),
    };
  }

  /**
   * Internal method to get wind data by level
   */
  private async getWindByLevel(
    level: GfsLevel,
    query: GribQueryDto,
    res: Response,
  ): Promise<GribDataResponse | GribPointResponse> {
    const data = await this.gfsFetcher.getWindData(level);
    const times = this.gfsFetcher.getTimes(level);

    if (!data || !times) {
      throw new NotFoundException(`No GFS wind data available for ${level}`);
    }

    // Point query
    if (query.lon !== undefined && query.lat !== undefined) {
      const u = this.processingService.interpolateAt(data.u, query.lon, query.lat);
      const v = this.processingService.interpolateAt(data.v, query.lon, query.lat);

      const speed = Math.sqrt(u * u + v * v);
      const direction = (270 - (Math.atan2(v, u) * 180) / Math.PI) % 360;

      return {
        lon: query.lon,
        lat: query.lat,
        speed,
        direction,
        u,
        v,
        level,
        validTime: times.validTime,
      };
    }

    // Grid data response
    res.setHeader('Cache-Control', 'public, max-age=1800');

    return {
      level,
      referenceTime: times.referenceTime,
      validTime: times.validTime,
      bounds: data.u.bounds,
      width: data.u.width,
      height: data.u.height,
      data: {
        u: 'Data available via /grib/gfs/wind/:level/image.png or point query',
        v: 'Data available via /grib/gfs/wind/:level/image.png or point query',
      },
    };
  }
}

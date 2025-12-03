import { Controller, Get, Post, Param, Query, Res, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam, ApiQuery } from '@nestjs/swagger';
import { Response } from 'express';
import { GetWmsTileDto, GetXyzTileDto, GetHistoricalTileDto, BackfillHistoryDto } from './dto';
import {
  EumetsatMumiProvider,
  EumetsatMtgProvider,
  NoaaNesdisProvider,
  NoaaNcepProvider,
} from './providers';
import { RasterArchiveService } from './services/raster-archive.service';

@ApiTags('raster')
@Controller('raster')
export class RasterController {
  constructor(
    private readonly eumetsatMumi: EumetsatMumiProvider,
    private readonly eumetsatMtg: EumetsatMtgProvider,
    private readonly noaaNesdis: NoaaNesdisProvider,
    private readonly noaaNcep: NoaaNcepProvider,
    private readonly archiveService: RasterArchiveService,
  ) {}

  // ==================== CAPABILITIES ====================

  @Get('capabilities')
  @ApiOperation({ summary: 'Get all available raster layers' })
  async getCapabilities() {
    return {
      providers: [
        {
          name: 'eumetsat-mumi',
          title: 'EUMETSAT MUMI WMS',
          layers: this.eumetsatMumi.getLayerInfo(),
        },
        {
          name: 'eumetsat-mtg',
          title: 'EUMETSAT MTG WMS',
          layers: this.eumetsatMtg.getLayerInfo(),
        },
        {
          name: 'noaa-nesdis',
          title: 'NOAA NESDIS XYZ Tiles',
          layers: [this.noaaNesdis.getLayerInfo()],
        },
        {
          name: 'noaa-ncep',
          title: 'NOAA NCEP Weather Radar (WMS)',
          description: 'MRMS radar composites, hazards, and warnings',
          layers: this.noaaNcep.getLayerInfo(),
        },
      ],
    };
  }

  // ==================== EUMETSAT MUMI ====================

  @Get('eumetsat/mumi/:layer')
  @ApiOperation({ summary: 'Get EUMETSAT MUMI WMS tile' })
  @ApiParam({ name: 'layer', enum: ['natural_color', 'ir_cloud'] })
  async getEumetsatMumiTile(
    @Param('layer') layer: string,
    @Query() dto: GetWmsTileDto,
    @Res() res: Response,
  ) {
    const result = await this.eumetsatMumi.getTile(layer, {
      bbox: dto.bbox,
      width: dto.width,
      height: dto.height,
      srs: dto.srs,
      format: dto.format,
    });

    res.set('Content-Type', result.contentType);
    res.set('Cache-Control', 'public, max-age=300');
    res.send(result.data);
  }

  // ==================== EUMETSAT MTG ====================

  @Get('eumetsat/mtg/:layer')
  @ApiOperation({ summary: 'Get EUMETSAT MTG WMS tile' })
  @ApiParam({ name: 'layer', enum: ['geocolor'] })
  async getEumetsatMtgTile(
    @Param('layer') layer: string,
    @Query() dto: GetWmsTileDto,
    @Res() res: Response,
  ) {
    const result = await this.eumetsatMtg.getTile(layer, {
      bbox: dto.bbox,
      width: dto.width,
      height: dto.height,
      srs: dto.srs,
      format: dto.format,
    });

    res.set('Content-Type', result.contentType);
    res.set('Cache-Control', 'public, max-age=300');
    res.send(result.data);
  }

  // ==================== NOAA NCEP (Weather Radar) ====================

  @Get('noaa/ncep/layers')
  @ApiOperation({ summary: 'Get available NOAA NCEP radar layers' })
  getNoaaNcepLayers() {
    return {
      provider: 'noaa-ncep',
      title: 'NOAA NCEP Weather Radar',
      description: 'Multi-Radar/Multi-Sensor (MRMS) composites and hazards',
      layers: this.noaaNcep.getLayerInfo(),
      regions: ['conus', 'alaska', 'hawaii', 'carib', 'regions'],
      products: {
        bref: 'Base Reflectivity',
        cref: 'Composite Reflectivity',
        echo_tops: 'Enhanced Echo Tops',
        precip_type: 'Precipitation Type',
        hazards: 'Watches, Warnings & Advisories',
      },
    };
  }

  @Get('noaa/ncep/:layer')
  @ApiOperation({ summary: 'Get NOAA NCEP radar WMS tile' })
  @ApiParam({
    name: 'layer',
    enum: [
      'conus_bref', 'conus_cref', 'conus_echo_tops', 'conus_precip_type',
      'alaska_bref', 'alaska_cref',
      'hawaii_bref', 'hawaii_cref',
      'carib_bref', 'carib_cref',
      'regions_bref', 'regions_cref',
      'hazards',
    ],
    description: 'Radar layer name',
  })
  async getNoaaNcepTile(
    @Param('layer') layer: string,
    @Query() dto: GetWmsTileDto,
    @Res() res: Response,
  ) {
    const result = await this.noaaNcep.getTile(layer, {
      bbox: dto.bbox,
      width: dto.width,
      height: dto.height,
      srs: dto.srs,
      format: dto.format,
    });

    res.set('Content-Type', result.contentType);
    res.set('Cache-Control', 'public, max-age=120'); // 2 min cache for radar
    res.send(result.data);
  }

  // ==================== NOAA NESDIS ====================

  @Get('noaa/nesdis/:z/:x/:y')
  @ApiOperation({ summary: 'Get NOAA NESDIS GeoColor tile (XYZ)' })
  async getNoaaNesdisTile(
    @Param('z') z: string,
    @Param('x') x: string,
    @Param('y') y: string,
    @Res() res: Response,
  ) {
    const result = await this.noaaNesdis.getTile({
      z: parseInt(z, 10),
      x: parseInt(x, 10),
      y: parseInt(y, 10),
    });

    res.set('Content-Type', result.contentType);
    res.set('Cache-Control', 'public, max-age=300');
    res.send(result.data);
  }

  // ==================== HISTORICAL ARCHIVE ====================

  @Get('history/providers')
  @ApiOperation({ summary: 'Get archivable providers and their layers' })
  getArchivableProviders() {
    return {
      providers: this.archiveService.getArchivableProviders(),
      endpoints: {
        getImage: 'GET /raster/history/:provider/:layer?date=YYYY-MM-DD',
        getDates: 'GET /raster/history/:provider/:layer/dates',
        getStats: 'GET /raster/history/stats',
        backfill: 'POST /raster/history/:provider/:layer/backfill',
        captureDaily: 'POST /raster/history/capture-daily',
      },
    };
  }

  @Get('history/stats')
  @ApiOperation({ summary: 'Get raster archive storage statistics' })
  async getArchiveStats() {
    return this.archiveService.getStorageStats();
  }

  @Get('history/:provider/:layer/dates')
  @ApiOperation({ summary: 'Get available dates for a provider/layer' })
  @ApiParam({ name: 'provider', enum: ['eumetsat-mumi', 'eumetsat-mtg'] })
  @ApiParam({ name: 'layer', description: 'Layer name (e.g., natural_color, ir_cloud, geocolor)' })
  @ApiQuery({ name: 'startDate', required: false, description: 'Start date filter (YYYY-MM-DD)' })
  @ApiQuery({ name: 'endDate', required: false, description: 'End date filter (YYYY-MM-DD)' })
  async getAvailableDates(
    @Param('provider') provider: string,
    @Param('layer') layer: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    const dates = await this.archiveService.getAvailableDates(
      provider,
      layer,
      startDate ? new Date(startDate) : undefined,
      endDate ? new Date(endDate) : undefined,
    );

    return {
      provider,
      layer,
      count: dates.length,
      dates,
    };
  }

  @Get('history/:provider/:layer')
  @ApiOperation({ summary: 'Get historical satellite image for a specific date' })
  @ApiParam({ name: 'provider', enum: ['eumetsat-mumi', 'eumetsat-mtg'] })
  @ApiParam({ name: 'layer', description: 'Layer name' })
  async getHistoricalImage(
    @Param('provider') provider: string,
    @Param('layer') layer: string,
    @Query() dto: GetHistoricalTileDto,
    @Res() res: Response,
  ) {
    const date = new Date(dto.date);
    const result = await this.archiveService.getSnapshotImage(provider, layer, date);

    res.set('Content-Type', result.contentType);
    res.set('Cache-Control', 'public, max-age=86400'); // 1 day cache for historical
    res.send(result.data);
  }

  @Post('history/capture-daily')
  @ApiOperation({ summary: 'Capture daily snapshots for all configured providers' })
  async captureDailySnapshots() {
    return this.archiveService.captureDailySnapshots();
  }

  @Post('history/:provider/:layer/backfill')
  @ApiOperation({ summary: 'Backfill historical data for a date range' })
  @ApiParam({ name: 'provider', enum: ['eumetsat-mumi', 'eumetsat-mtg'] })
  @ApiParam({ name: 'layer', description: 'Layer name' })
  async backfillHistory(
    @Param('provider') provider: string,
    @Param('layer') layer: string,
    @Body() dto: BackfillHistoryDto,
  ) {
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);

    return this.archiveService.backfillHistory(provider, layer, startDate, endDate);
  }
}

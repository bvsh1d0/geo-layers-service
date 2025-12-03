import { Controller, Get, Param, Query, Res, Header } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam } from '@nestjs/swagger';
import { Response } from 'express';
import { GetWmsTileDto, GetXyzTileDto } from './dto';
import {
  EumetsatMumiProvider,
  EumetsatMtgProvider,
  NoaaNesdisProvider,
} from './providers';

@ApiTags('raster')
@Controller('raster')
export class RasterController {
  constructor(
    private readonly eumetsatMumi: EumetsatMumiProvider,
    private readonly eumetsatMtg: EumetsatMtgProvider,
    private readonly noaaNesdis: NoaaNesdisProvider,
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
}

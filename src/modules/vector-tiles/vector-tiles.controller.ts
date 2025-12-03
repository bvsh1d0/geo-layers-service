import { Controller, Get, Param, Res, Logger, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { Response } from 'express';
import { VectorTilesService, LayerName } from './vector-tiles.service';

@ApiTags('Vector Tiles')
@Controller('vector-tiles')
export class VectorTilesController {
  private readonly logger = new Logger(VectorTilesController.name);

  constructor(private readonly vectorTilesService: VectorTilesService) {}

  @Get('layers')
  @ApiOperation({ summary: 'Get available vector tile layers' })
  @ApiResponse({ status: 200, description: 'List of available layers' })
  getLayers() {
    return this.vectorTilesService.getAvailableLayers();
  }

  @Get(':layer/:z/:x/:y.mvt')
  @ApiOperation({ summary: 'Get MVT tile for a layer' })
  @ApiParam({ name: 'layer', enum: ['hydrosheds', 'soils', 'properties'] })
  @ApiParam({ name: 'z', description: 'Zoom level' })
  @ApiParam({ name: 'x', description: 'Tile X coordinate' })
  @ApiParam({ name: 'y', description: 'Tile Y coordinate' })
  @ApiResponse({ status: 200, description: 'MVT tile data' })
  async getTile(
    @Param('layer') layer: LayerName,
    @Param('z', ParseIntPipe) z: number,
    @Param('x', ParseIntPipe) x: number,
    @Param('y', ParseIntPipe) y: number,
    @Res() res: Response,
  ) {
    try {
      const tile = await this.vectorTilesService.getTile(layer, { z, x, y });

      res.setHeader('Content-Type', 'application/x-protobuf');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(tile);
    } catch (error) {
      this.logger.error(`Failed to get tile ${layer}/${z}/${x}/${y}: ${error}`);
      res.status(404).send();
    }
  }

  @Get(':layer/:z/:x/:y.pbf')
  @ApiOperation({ summary: 'Get PBF tile for a layer (alias for MVT)' })
  @ApiParam({ name: 'layer', enum: ['hydrosheds', 'soils', 'properties'] })
  @ApiParam({ name: 'z', description: 'Zoom level' })
  @ApiParam({ name: 'x', description: 'Tile X coordinate' })
  @ApiParam({ name: 'y', description: 'Tile Y coordinate' })
  @ApiResponse({ status: 200, description: 'PBF tile data' })
  async getTilePbf(
    @Param('layer') layer: LayerName,
    @Param('z', ParseIntPipe) z: number,
    @Param('x', ParseIntPipe) x: number,
    @Param('y', ParseIntPipe) y: number,
    @Res() res: Response,
  ) {
    return this.getTile(layer, z, x, y, res);
  }
}

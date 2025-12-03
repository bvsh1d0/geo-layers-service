import { Controller, Get, Param, Res, Post, Body, Delete, Logger, StreamableFile } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Response } from 'express';
import { PmtilesGeneratorService, PmtilesGenerateParams } from './services/pmtiles-generator.service';
import { TilesScheduler } from './schedulers/tiles.scheduler';

@ApiTags('Tiles')
@Controller('tiles')
export class TilesController {
  private readonly logger = new Logger(TilesController.name);

  constructor(
    private readonly pmtilesGenerator: PmtilesGeneratorService,
    private readonly tilesScheduler: TilesScheduler,
  ) {}

  @Get('status')
  @ApiOperation({ summary: 'Check tiles service status' })
  @ApiResponse({ status: 200, description: 'Service status and tippecanoe availability' })
  async getStatus() {
    const hasTippecanoe = await this.pmtilesGenerator.checkTippecanoe();
    const tiles = await this.pmtilesGenerator.listTiles();

    return {
      tippecanoeInstalled: hasTippecanoe,
      tilesAvailable: tiles.length,
      tiles,
      timestamp: new Date(),
    };
  }

  @Get('list')
  @ApiOperation({ summary: 'List all generated PMTiles files' })
  @ApiResponse({ status: 200, description: 'List of PMTiles files' })
  async listTiles() {
    return this.pmtilesGenerator.listTiles();
  }

  @Get(':name')
  @ApiOperation({ summary: 'Download a PMTiles file' })
  @ApiResponse({ status: 200, description: 'PMTiles file content' })
  @ApiResponse({ status: 404, description: 'File not found' })
  async getTileFile(@Param('name') name: string, @Res() res: Response) {
    // Ensure .pmtiles extension
    const fileName = name.endsWith('.pmtiles') ? name : `${name}.pmtiles`;

    const buffer = await this.pmtilesGenerator.getTileFile(fileName);
    if (!buffer) {
      return res.status(404).json({ error: 'File not found' });
    }

    res.setHeader('Content-Type', 'application/x-protobuf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buffer);
  }

  @Post('generate/wildfires')
  @ApiOperation({ summary: 'Manually trigger wildfires PMTiles generation' })
  @ApiResponse({ status: 200, description: 'Generation started' })
  async generateWildfires() {
    this.logger.log('Manual wildfires PMTiles generation triggered');

    // Run async without waiting
    this.tilesScheduler.generateWildfiresPmtiles().catch((err) => {
      this.logger.error(`Manual generation failed: ${err}`);
    });

    return {
      status: 'started',
      message: 'Wildfires PMTiles generation started',
      timestamp: new Date(),
    };
  }

  @Delete(':name')
  @ApiOperation({ summary: 'Delete a PMTiles file' })
  @ApiResponse({ status: 200, description: 'File deleted' })
  @ApiResponse({ status: 404, description: 'File not found' })
  async deleteTile(@Param('name') name: string) {
    const fileName = name.endsWith('.pmtiles') ? name : `${name}.pmtiles`;
    const deleted = await this.pmtilesGenerator.deleteTile(fileName);

    if (!deleted) {
      return { error: 'File not found', name: fileName };
    }

    return { deleted: true, name: fileName };
  }
}

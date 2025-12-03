import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { PmtilesGeneratorService } from '../services/pmtiles-generator.service';
import { WildfiresProvider } from '@/modules/geojson/providers';
import { Env } from '@/config/env';

@Injectable()
export class TilesScheduler {
  private readonly logger = new Logger(TilesScheduler.name);

  constructor(
    private readonly configService: ConfigService<Env, true>,
    private readonly pmtilesGenerator: PmtilesGeneratorService,
    private readonly wildfiresProvider: WildfiresProvider,
  ) {}

  /**
   * Generate wildfires PMTiles daily
   */
  @Cron(CronExpression.EVERY_DAY_AT_1AM)
  async generateWildfiresPmtiles() {
    const schedulerEnabled = this.configService.get('SCHEDULER_ENABLED', {
      infer: true,
    });
    if (!schedulerEnabled) {
      return;
    }

    this.logger.log('Starting wildfires PMTiles generation');

    try {
      // Check if tippecanoe is available
      const hasTippecanoe = await this.pmtilesGenerator.checkTippecanoe();
      if (!hasTippecanoe) {
        this.logger.warn('tippecanoe not installed, skipping PMTiles generation');
        return;
      }

      // Fetch wildfires data (last 7 days)
      const response = await this.wildfiresProvider.execute({ days: 7 });
      const wildfires = response.data as import('@/common/types/layer-types').GeoJSONFeatureCollection;

      if (!wildfires || !wildfires.features?.length) {
        this.logger.warn('No wildfire data available');
        return;
      }

      // Generate PMTiles
      const result = await this.pmtilesGenerator.generate({
        inputGeoJson: wildfires,
        outputName: `wildfires-${new Date().toISOString().split('T')[0]}`,
        layerName: 'wildfires',
        minZoom: 0,
        maxZoom: 14,
        dropRate: 2.5,
        clusterDistance: 50,
      });

      this.logger.log(
        `Wildfires PMTiles generated: ${result.filePath} (${Math.round(result.fileSize / 1024)}KB)`,
      );
    } catch (error) {
      this.logger.error(`Failed to generate wildfires PMTiles: ${error}`);
    }
  }
}

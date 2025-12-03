import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { Env } from '@/config/env';
import { RasterArchiveService } from '@/modules/raster/services/raster-archive.service';

@Injectable()
export class RasterSnapshotScheduler {
  private readonly logger = new Logger(RasterSnapshotScheduler.name);
  private readonly isEnabled: boolean;

  constructor(
    private readonly configService: ConfigService<Env, true>,
    private readonly archiveService: RasterArchiveService,
  ) {
    this.isEnabled = this.configService.get('SCHEDULER_ENABLED', { infer: true }) ?? true;
  }

  // Run at 2 AM UTC daily for raster snapshots
  @Cron('0 2 * * *', {
    name: 'raster-daily-snapshot',
    timeZone: 'UTC',
  })
  async collectRasterSnapshots() {
    if (!this.isEnabled) {
      this.logger.debug('Scheduler disabled, skipping raster snapshots');
      return;
    }

    this.logger.log('Starting daily raster snapshot collection');

    try {
      const result = await this.archiveService.captureDailySnapshots();
      this.logger.log(
        `Raster snapshot collection completed: ${result.success} success, ${result.failed} failed`,
      );

      for (const r of result.results) {
        if (r.success) {
          this.logger.log(`  ✓ ${r.provider}/${r.layer}`);
        } else {
          this.logger.error(`  ✗ ${r.provider}/${r.layer}: ${r.error}`);
        }
      }
    } catch (error) {
      this.logger.error(`Failed to collect raster snapshots: ${error}`);
    }
  }
}

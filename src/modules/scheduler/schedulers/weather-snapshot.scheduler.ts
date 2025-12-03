import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { Env } from '@/config/env';
import { WeatherCacheService } from '@/modules/timeseries/services/weather-cache.service';

@Injectable()
export class WeatherSnapshotScheduler {
  private readonly logger = new Logger(WeatherSnapshotScheduler.name);
  private readonly isEnabled: boolean;

  constructor(
    private readonly configService: ConfigService<Env, true>,
    private readonly cacheService: WeatherCacheService,
  ) {
    this.isEnabled = this.configService.get('SCHEDULER_ENABLED', { infer: true }) ?? true;
  }

  // Run at 3 AM UTC daily for weather snapshots
  @Cron('0 3 * * *', {
    name: 'weather-daily-snapshot',
    timeZone: 'UTC',
  })
  async collectWeatherSnapshots() {
    if (!this.isEnabled) {
      this.logger.debug('Scheduler disabled, skipping weather snapshots');
      return;
    }

    this.logger.log('Starting daily weather cache collection');

    try {
      const result = await this.cacheService.fetchDailyForAllLocations();
      this.logger.log(
        `Weather cache collection completed: ${result.success} success, ${result.failed} failed`,
      );

      for (const r of result.results) {
        if (r.success) {
          this.logger.log(`  ✓ ${r.location}`);
        } else {
          this.logger.error(`  ✗ ${r.location}: ${r.error}`);
        }
      }
    } catch (error) {
      this.logger.error(`Failed to collect weather snapshots: ${error}`);
    }
  }
}

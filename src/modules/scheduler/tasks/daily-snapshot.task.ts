import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { Env } from '@/config/env';
import { LayerProvider, LAYER_CONFIGS } from '@/common/types/layer-types';
import { SnapshotStorageService } from '@/modules/snapshots/services/snapshot-storage.service';
import {
  VolcanoesProvider,
  ActiveVolcanoesProvider,
  EarthquakesProvider,
  ActiveStormsProvider,
  RecentStormsProvider,
  BuoysRecentProvider,
  BuoysLatestProvider,
  NWSWeatherStationsProvider,
  AZOSWeatherNetworkProvider,
} from '@/modules/geojson/providers';

@Injectable()
export class DailySnapshotTask {
  private readonly logger = new Logger(DailySnapshotTask.name);
  private readonly isEnabled: boolean;

  constructor(
    private readonly configService: ConfigService<Env, true>,
    private readonly snapshotStorage: SnapshotStorageService,
    private readonly volcanoesProvider: VolcanoesProvider,
    private readonly activeVolcanoesProvider: ActiveVolcanoesProvider,
    private readonly earthquakesProvider: EarthquakesProvider,
    private readonly activeStormsProvider: ActiveStormsProvider,
    private readonly recentStormsProvider: RecentStormsProvider,
    private readonly buoysRecentProvider: BuoysRecentProvider,
    private readonly buoysLatestProvider: BuoysLatestProvider,
    private readonly nwsWeatherStationsProvider: NWSWeatherStationsProvider,
    private readonly azosWeatherNetworkProvider: AZOSWeatherNetworkProvider,
  ) {
    this.isEnabled = this.configService.get('SCHEDULER_ENABLED', { infer: true }) ?? true;
  }

  // Run at midnight UTC for daily layers
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT, {
    name: 'daily-snapshot',
    timeZone: 'UTC',
  })
  async collectDailySnapshots() {
    if (!this.isEnabled) {
      this.logger.debug('Scheduler disabled, skipping daily snapshots');
      return;
    }

    this.logger.log('Starting daily snapshot collection');

    const dailyProviders: Array<{
      provider: LayerProvider;
      fetcher: () => Promise<any>;
    }> = [
      { provider: LayerProvider.VOLCANOES, fetcher: () => this.volcanoesProvider.execute() },
      { provider: LayerProvider.ACTIVE_VOLCANOES, fetcher: () => this.activeVolcanoesProvider.execute() },
      { provider: LayerProvider.ACTIVE_STORMS, fetcher: () => this.activeStormsProvider.execute() },
      { provider: LayerProvider.RECENT_STORMS, fetcher: () => this.recentStormsProvider.execute() },
      { provider: LayerProvider.BUOYS_RECENT, fetcher: () => this.buoysRecentProvider.execute() },
      { provider: LayerProvider.BUOYS_LATEST, fetcher: () => this.buoysLatestProvider.execute() },
      { provider: LayerProvider.NWS_WEATHER_STATIONS, fetcher: () => this.nwsWeatherStationsProvider.execute() },
      { provider: LayerProvider.AZOS_WEATHER_NETWORK, fetcher: () => this.azosWeatherNetworkProvider.execute() },
    ];

    for (const { provider, fetcher } of dailyProviders) {
      const config = LAYER_CONFIGS[provider];
      if (!config.supportsSnapshot) continue;

      try {
        this.logger.log(`Collecting snapshot for ${provider}`);
        const response = await fetcher();
        await this.snapshotStorage.storeSnapshot(provider, response);
        this.logger.log(`Snapshot stored for ${provider}: ${response.count} features`);
      } catch (error) {
        this.logger.error(`Failed to collect ${provider}: ${error}`);
      }
    }

    this.logger.log('Daily snapshot collection completed');
  }

  // Run every 6 hours for high-priority layers
  @Cron('0 */6 * * *', {
    name: 'high-freq-snapshot',
    timeZone: 'UTC',
  })
  async collectHighFrequencySnapshots() {
    if (!this.isEnabled) return;

    this.logger.log('Starting high-frequency snapshot collection');

    try {
      // Earthquakes - last 24 hours
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const earthquakeResponse = await this.earthquakesProvider.execute({
        startTime: yesterday.toISOString(),
        endTime: new Date().toISOString(),
        minMagnitude: 4.5,
      });
      await this.snapshotStorage.storeSnapshot(LayerProvider.EARTHQUAKES, earthquakeResponse);
      this.logger.log(`Earthquake snapshot stored: ${earthquakeResponse.count} features`);
    } catch (error) {
      this.logger.error(`Failed to collect earthquakes: ${error}`);
    }

    this.logger.log('High-frequency snapshot collection completed');
  }
}

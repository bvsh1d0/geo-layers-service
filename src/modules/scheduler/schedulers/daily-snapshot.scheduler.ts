import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Env } from '@/config/env';
import { LayerProvider, LAYER_CONFIGS } from '@/common/types/layer-types';
import { SnapshotStorageService } from '@/modules/snapshots/services/snapshot-storage.service';
import { FeatureExtractionService } from '@/modules/snapshots/services/feature-extraction.service';
import { ExternalLayerSource } from '@/modules/snapshots/entities/external-layer-source.entity';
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
  WildfiresProvider,
  Wis2StationsProvider,
} from '@/modules/geojson/providers';

export type ProviderKey =
  | 'volcanoes'
  | 'active-volcanoes'
  | 'earthquakes'
  | 'wildfires'
  | 'active-storms'
  | 'recent-storms'
  | 'buoys-recent'
  | 'buoys-latest'
  | 'nws-weather-stations'
  | 'azos-weather-network'
  | 'wis2-stations';

export interface TriggerResult {
  provider: string;
  success: boolean;
  featureCount?: number;
  snapshotId?: string;
  newFeatures?: number;
  updatedFeatures?: number;
  error?: string;
}

@Injectable()
export class DailySnapshotScheduler {
  private readonly logger = new Logger(DailySnapshotScheduler.name);
  private readonly isEnabled: boolean;
  private lastRunTimes: Record<string, Date> = {};

  constructor(
    private readonly configService: ConfigService<Env, true>,
    private readonly snapshotStorage: SnapshotStorageService,
    private readonly featureExtraction: FeatureExtractionService,
    @InjectRepository(ExternalLayerSource)
    private readonly sourceRepository: Repository<ExternalLayerSource>,
    private readonly volcanoesProvider: VolcanoesProvider,
    private readonly activeVolcanoesProvider: ActiveVolcanoesProvider,
    private readonly earthquakesProvider: EarthquakesProvider,
    private readonly activeStormsProvider: ActiveStormsProvider,
    private readonly recentStormsProvider: RecentStormsProvider,
    private readonly buoysRecentProvider: BuoysRecentProvider,
    private readonly buoysLatestProvider: BuoysLatestProvider,
    private readonly nwsWeatherStationsProvider: NWSWeatherStationsProvider,
    private readonly azosWeatherNetworkProvider: AZOSWeatherNetworkProvider,
    private readonly wildfiresProvider: WildfiresProvider,
    private readonly wis2StationsProvider: Wis2StationsProvider,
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
      { provider: LayerProvider.WILDFIRES, fetcher: () => this.wildfiresProvider.execute({ days: 7 }) },
      { provider: LayerProvider.WIS2_STATIONS, fetcher: () => this.wis2StationsProvider.execute({}) },
    ];

    const storedSnapshots: Array<{ provider: LayerProvider; snapshotId: string }> = [];

    for (const { provider, fetcher } of dailyProviders) {
      const config = LAYER_CONFIGS[provider];
      if (!config.supportsSnapshot) continue;

      try {
        this.logger.log(`Collecting snapshot for ${provider}`);
        const response = await fetcher();
        const snapshot = await this.snapshotStorage.storeSnapshot(provider, response);
        storedSnapshots.push({ provider, snapshotId: snapshot.id });
        this.logger.log(`Snapshot stored for ${provider}: ${response.count} features`);
      } catch (error) {
        this.logger.error(`Failed to collect ${provider}: ${error}`);
      }
    }

    // Extract features from all stored snapshots
    this.logger.log('Extracting features from snapshots...');
    for (const { provider, snapshotId } of storedSnapshots) {
      try {
        const result = await this.featureExtraction.extractFromSnapshot(snapshotId);
        this.logger.log(
          `Extracted ${provider}: ${result.newFeatures} new, ${result.updatedFeatures} updated`,
        );
      } catch (error) {
        this.logger.error(`Failed to extract features for ${provider}: ${error}`);
      }
    }

    // Compute daily aggregates for all sources
    await this.computeDailyAggregates();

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
      const snapshot = await this.snapshotStorage.storeSnapshot(LayerProvider.EARTHQUAKES, earthquakeResponse);
      this.logger.log(`Earthquake snapshot stored: ${earthquakeResponse.count} features`);

      // Extract features from earthquake snapshot
      const result = await this.featureExtraction.extractFromSnapshot(snapshot.id);
      this.logger.log(
        `Extracted earthquakes: ${result.newFeatures} new, ${result.updatedFeatures} updated`,
      );
    } catch (error) {
      this.logger.error(`Failed to collect earthquakes: ${error}`);
    }

    this.logger.log('High-frequency snapshot collection completed');
  }

  // Compute daily aggregates for all sources - runs at 1 AM UTC
  @Cron('0 1 * * *', {
    name: 'daily-aggregates',
    timeZone: 'UTC',
  })
  async computeDailyAggregates() {
    if (!this.isEnabled) return;

    this.logger.log('Computing daily aggregates...');

    const sources = await this.sourceRepository.find();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    for (const source of sources) {
      try {
        const aggregate = await this.featureExtraction.computeDailyAggregate(
          source.id,
          yesterday,
        );
        this.logger.log(
          `Aggregate computed for ${source.providerKey}: ` +
          `${aggregate.featureCount} features, ${aggregate.newFeatures} new`,
        );
      } catch (error) {
        this.logger.error(`Failed to compute aggregate for ${source.providerKey}: ${error}`);
      }
    }

    this.logger.log('Daily aggregate computation completed');
  }

  // ============================================
  // Public methods for manual triggering
  // ============================================

  /**
   * Get current scheduler status
   */
  getStatus() {
    return {
      enabled: this.isEnabled,
      lastRunTimes: this.lastRunTimes,
      schedules: {
        dailySnapshot: 'EVERY_DAY_AT_MIDNIGHT (UTC)',
        highFrequencySnapshot: 'Every 6 hours (UTC)',
        dailyAggregates: '1 AM UTC',
      },
    };
  }

  /**
   * Trigger snapshot for a single provider
   */
  async triggerProvider(providerKey: ProviderKey): Promise<TriggerResult> {
    const providerMap = this.getProviderMap();
    const entry = providerMap[providerKey];

    if (!entry) {
      return {
        provider: providerKey,
        success: false,
        error: `Unknown provider: ${providerKey}`,
      };
    }

    try {
      this.logger.log(`Manual trigger: collecting snapshot for ${providerKey}`);
      const response = await entry.fetcher();
      const snapshot = await this.snapshotStorage.storeSnapshot(entry.layerProvider, response);

      this.logger.log(`Manual trigger: extracting features for ${providerKey}`);
      const extractResult = await this.featureExtraction.extractFromSnapshot(snapshot.id);

      this.lastRunTimes[providerKey] = new Date();

      return {
        provider: providerKey,
        success: true,
        featureCount: response.count || response.features?.length || 0,
        snapshotId: snapshot.id,
        newFeatures: extractResult.newFeatures,
        updatedFeatures: extractResult.updatedFeatures,
      };
    } catch (error) {
      this.logger.error(`Manual trigger failed for ${providerKey}: ${error}`);
      return {
        provider: providerKey,
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Trigger snapshots for all providers
   */
  async triggerAll(): Promise<TriggerResult[]> {
    const providerMap = this.getProviderMap();
    const results: TriggerResult[] = [];

    for (const providerKey of Object.keys(providerMap) as ProviderKey[]) {
      const result = await this.triggerProvider(providerKey);
      results.push(result);
    }

    return results;
  }

  /**
   * Get mapping of provider keys to their fetchers and LayerProvider enums
   */
  private getProviderMap(): Record<
    ProviderKey,
    { layerProvider: LayerProvider; fetcher: () => Promise<any> }
  > {
    return {
      'volcanoes': {
        layerProvider: LayerProvider.VOLCANOES,
        fetcher: () => this.volcanoesProvider.execute(),
      },
      'active-volcanoes': {
        layerProvider: LayerProvider.ACTIVE_VOLCANOES,
        fetcher: () => this.activeVolcanoesProvider.execute(),
      },
      'earthquakes': {
        layerProvider: LayerProvider.EARTHQUAKES,
        fetcher: () => {
          const yesterday = new Date();
          yesterday.setDate(yesterday.getDate() - 1);
          return this.earthquakesProvider.execute({
            startTime: yesterday.toISOString(),
            endTime: new Date().toISOString(),
            minMagnitude: 4.5,
          });
        },
      },
      'wildfires': {
        layerProvider: LayerProvider.WILDFIRES,
        fetcher: () => this.wildfiresProvider.execute({ days: 7 }),
      },
      'active-storms': {
        layerProvider: LayerProvider.ACTIVE_STORMS,
        fetcher: () => this.activeStormsProvider.execute(),
      },
      'recent-storms': {
        layerProvider: LayerProvider.RECENT_STORMS,
        fetcher: () => this.recentStormsProvider.execute(),
      },
      'buoys-recent': {
        layerProvider: LayerProvider.BUOYS_RECENT,
        fetcher: () => this.buoysRecentProvider.execute(),
      },
      'buoys-latest': {
        layerProvider: LayerProvider.BUOYS_LATEST,
        fetcher: () => this.buoysLatestProvider.execute(),
      },
      'nws-weather-stations': {
        layerProvider: LayerProvider.NWS_WEATHER_STATIONS,
        fetcher: () => this.nwsWeatherStationsProvider.execute(),
      },
      'azos-weather-network': {
        layerProvider: LayerProvider.AZOS_WEATHER_NETWORK,
        fetcher: () => this.azosWeatherNetworkProvider.execute(),
      },
      'wis2-stations': {
        layerProvider: LayerProvider.WIS2_STATIONS,
        fetcher: () => this.wis2StationsProvider.execute({}),
      },
    };
  }
}

import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { FeatureCollection, Feature } from 'geojson';
import { GeoFeature } from '@/modules/snapshots/entities/geo-feature.entity';
import { ExternalLayerSource } from '@/modules/snapshots/entities/external-layer-source.entity';
import { DailyAggregate } from '@/modules/snapshots/entities/daily-aggregate.entity';
import {
  FeaturesQueryDto,
  StatsQueryDto,
  SAVED_PROVIDERS,
  PROVIDER_KEY_MAP,
  SavedProvider,
} from '../dto';

export interface FeatureResponse {
  type: 'FeatureCollection';
  features: Feature[];
  metadata: {
    provider: string;
    totalCount: number;
    limit: number;
    offset: number;
    lastUpdated: string | null;
  };
}

export interface StatsResponse {
  provider: string;
  period: {
    start: string;
    end: string;
  };
  aggregates: Array<{
    date: string;
    featureCount: number;
    newFeatures: number;
    updatedFeatures: number;
    removedFeatures: number;
  }>;
  totals: {
    totalFeatures: number;
    totalNew: number;
    totalUpdated: number;
    totalRemoved: number;
  };
}

@Injectable()
export class GeoFeaturesQueryService {
  private readonly logger = new Logger(GeoFeaturesQueryService.name);

  constructor(
    @InjectRepository(GeoFeature)
    private readonly featureRepository: Repository<GeoFeature>,
    @InjectRepository(ExternalLayerSource)
    private readonly sourceRepository: Repository<ExternalLayerSource>,
    @InjectRepository(DailyAggregate)
    private readonly aggregateRepository: Repository<DailyAggregate>,
  ) {}

  /**
   * Get list of available providers
   */
  getAvailableProviders(): SavedProvider[] {
    return [...SAVED_PROVIDERS];
  }

  /**
   * Validate provider name
   */
  private validateProvider(provider: string): string {
    const normalizedProvider = provider.toLowerCase() as SavedProvider;
    if (!SAVED_PROVIDERS.includes(normalizedProvider)) {
      throw new BadRequestException(
        `Invalid provider: ${provider}. Available providers: ${SAVED_PROVIDERS.join(', ')}`,
      );
    }
    return PROVIDER_KEY_MAP[normalizedProvider];
  }

  /**
   * Get source ID for a provider
   */
  private async getSourceId(providerKey: string): Promise<number> {
    const source = await this.sourceRepository.findOne({
      where: { providerKey },
    });

    if (!source) {
      throw new NotFoundException(`Provider not found in database: ${providerKey}`);
    }

    return source.id;
  }

  /**
   * Parse bbox string to array
   */
  private parseBbox(bbox?: string): [number, number, number, number] | null {
    if (!bbox) return null;

    const parts = bbox.split(',').map(Number);
    if (parts.length !== 4 || parts.some(isNaN)) {
      throw new BadRequestException('Invalid bbox format. Expected: minLon,minLat,maxLon,maxLat');
    }

    return parts as [number, number, number, number];
  }

  /**
   * Get latest features for a provider
   */
  async getLatestFeatures(
    provider: string,
    query: FeaturesQueryDto,
  ): Promise<FeatureResponse> {
    const providerKey = this.validateProvider(provider);
    const sourceId = await this.getSourceId(providerKey);

    const limit = query.limit || 1000;
    const offset = query.offset || 0;
    const activeOnly = query.active !== false;
    const bbox = this.parseBbox(query.bbox);

    let queryBuilder = this.featureRepository
      .createQueryBuilder('f')
      .select([
        'f.id',
        'f.externalId',
        'f.properties',
        'f.firstSeenAt',
        'f.lastSeenAt',
        'f.version',
        'f.isActive',
      ])
      .addSelect('ST_AsGeoJSON(f.geometry)::json', 'geometry')
      .where('f.sourceId = :sourceId', { sourceId });

    if (activeOnly) {
      queryBuilder = queryBuilder.andWhere('f.isActive = true');
    }

    if (query.date) {
      const date = new Date(query.date);
      queryBuilder = queryBuilder
        .andWhere('f.firstSeenAt <= :date', { date })
        .andWhere('f.lastSeenAt >= :date', { date });
    }

    if (bbox) {
      const [minLon, minLat, maxLon, maxLat] = bbox;
      queryBuilder = queryBuilder.andWhere(
        'f.geometry && ST_MakeEnvelope(:minLon, :minLat, :maxLon, :maxLat, 4326)',
        { minLon, minLat, maxLon, maxLat },
      );
    }

    // Get total count
    const totalCount = await queryBuilder.getCount();

    // Get features with pagination
    const results = await queryBuilder
      .orderBy('f.lastSeenAt', 'DESC')
      .limit(limit)
      .offset(offset)
      .getRawMany();

    // Get last update time
    const lastFeature = await this.featureRepository.findOne({
      where: { sourceId },
      order: { lastSeenAt: 'DESC' },
      select: ['lastSeenAt'],
    });

    const features: Feature[] = results.map((row) => ({
      type: 'Feature' as const,
      id: row.f_external_id || row.f_id,
      geometry: row.geometry,
      properties: {
        ...row.f_properties,
        _meta: {
          id: row.f_id,
          externalId: row.f_external_id,
          firstSeenAt: row.f_first_seen_at,
          lastSeenAt: row.f_last_seen_at,
          version: row.f_version,
          isActive: row.f_is_active,
        },
      },
    }));

    return {
      type: 'FeatureCollection',
      features,
      metadata: {
        provider,
        totalCount,
        limit,
        offset,
        lastUpdated: lastFeature?.lastSeenAt?.toISOString() || null,
      },
    };
  }

  /**
   * Get a single feature by external ID
   */
  async getFeatureById(
    provider: string,
    externalId: string,
  ): Promise<Feature | null> {
    const providerKey = this.validateProvider(provider);
    const sourceId = await this.getSourceId(providerKey);

    const result = await this.featureRepository
      .createQueryBuilder('f')
      .select([
        'f.id',
        'f.externalId',
        'f.properties',
        'f.firstSeenAt',
        'f.lastSeenAt',
        'f.version',
        'f.isActive',
      ])
      .addSelect('ST_AsGeoJSON(f.geometry)::json', 'geometry')
      .where('f.sourceId = :sourceId', { sourceId })
      .andWhere('f.externalId = :externalId', { externalId })
      .getRawOne();

    if (!result) {
      return null;
    }

    return {
      type: 'Feature',
      id: result.f_external_id || result.f_id,
      geometry: result.geometry,
      properties: {
        ...result.f_properties,
        _meta: {
          id: result.f_id,
          externalId: result.f_external_id,
          firstSeenAt: result.f_first_seen_at,
          lastSeenAt: result.f_last_seen_at,
          version: result.f_version,
          isActive: result.f_is_active,
        },
      },
    };
  }

  /**
   * Get daily statistics for a provider
   */
  async getStats(provider: string, query: StatsQueryDto): Promise<StatsResponse> {
    const providerKey = this.validateProvider(provider);
    const sourceId = await this.getSourceId(providerKey);

    // Default to last 30 days
    const endDate = query.endDate ? new Date(query.endDate) : new Date();
    const startDate = query.startDate
      ? new Date(query.startDate)
      : new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);

    const aggregates = await this.aggregateRepository.find({
      where: {
        sourceId,
        aggregateDate: Between(startDate, endDate),
      },
      order: { aggregateDate: 'ASC' },
    });

    const totals = aggregates.reduce(
      (acc, agg) => ({
        totalFeatures: acc.totalFeatures + agg.featureCount,
        totalNew: acc.totalNew + agg.newFeatures,
        totalUpdated: acc.totalUpdated + agg.updatedFeatures,
        totalRemoved: acc.totalRemoved + agg.removedFeatures,
      }),
      { totalFeatures: 0, totalNew: 0, totalUpdated: 0, totalRemoved: 0 },
    );

    return {
      provider,
      period: {
        start: startDate.toISOString().split('T')[0],
        end: endDate.toISOString().split('T')[0],
      },
      aggregates: aggregates.map((agg) => ({
        date: agg.aggregateDate.toISOString().split('T')[0],
        featureCount: agg.featureCount,
        newFeatures: agg.newFeatures,
        updatedFeatures: agg.updatedFeatures,
        removedFeatures: agg.removedFeatures,
      })),
      totals,
    };
  }

  /**
   * Get provider info and stats summary
   */
  async getProviderInfo(provider: string) {
    const providerKey = this.validateProvider(provider);
    const source = await this.sourceRepository.findOne({
      where: { providerKey },
    });

    if (!source) {
      throw new NotFoundException(`Provider not found: ${provider}`);
    }

    const activeCount = await this.featureRepository.count({
      where: { sourceId: source.id, isActive: true },
    });

    const totalCount = await this.featureRepository.count({
      where: { sourceId: source.id },
    });

    const lastFeature = await this.featureRepository.findOne({
      where: { sourceId: source.id },
      order: { lastSeenAt: 'DESC' },
      select: ['lastSeenAt'],
    });

    return {
      provider,
      providerKey: source.providerKey,
      displayName: source.displayName,
      geometryType: source.geometryType,
      updateFrequency: source.updateFrequency,
      isDynamic: source.isDynamic,
      stats: {
        activeFeatures: activeCount,
        totalFeatures: totalCount,
        lastUpdated: lastFeature?.lastSeenAt?.toISOString() || null,
      },
    };
  }
}

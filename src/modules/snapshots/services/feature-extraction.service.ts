import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { createHash } from 'crypto';
import { Geometry } from 'geojson';
import { GeoFeature } from '../entities/geo-feature.entity';
import { RawSnapshot } from '../entities/raw-snapshot.entity';
import { ExternalLayerSource } from '../entities/external-layer-source.entity';
import { DailyAggregate } from '../entities/daily-aggregate.entity';
import { GeoJSONFeatureCollection, GeoJSONFeature } from '@/common/types/layer-types';

interface ExtractionResult {
  sourceId: number;
  snapshotId: string;
  totalFeatures: number;
  newFeatures: number;
  updatedFeatures: number;
  unchangedFeatures: number;
  deactivatedFeatures: number;
  processingTimeMs: number;
}

@Injectable()
export class FeatureExtractionService {
  private readonly logger = new Logger(FeatureExtractionService.name);

  constructor(
    @InjectRepository(GeoFeature)
    private readonly featureRepository: Repository<GeoFeature>,
    @InjectRepository(RawSnapshot)
    private readonly snapshotRepository: Repository<RawSnapshot>,
    @InjectRepository(ExternalLayerSource)
    private readonly sourceRepository: Repository<ExternalLayerSource>,
    @InjectRepository(DailyAggregate)
    private readonly aggregateRepository: Repository<DailyAggregate>,
  ) {}

  /**
   * Extract features from a raw snapshot and upsert into geo_features table
   * Tracks feature lifecycle: new, updated, removed
   */
  async extractFromSnapshot(snapshotId: string): Promise<ExtractionResult> {
    const startTime = Date.now();

    const snapshot = await this.snapshotRepository.findOne({
      where: { id: snapshotId },
      relations: ['source'],
    });

    if (!snapshot) {
      throw new Error(`Snapshot not found: ${snapshotId}`);
    }

    const source = snapshot.source;
    const rawData = snapshot.rawData as GeoJSONFeatureCollection;

    if (!rawData?.features || !Array.isArray(rawData.features)) {
      this.logger.warn(`No features in snapshot ${snapshotId}`);
      return {
        sourceId: source.id,
        snapshotId,
        totalFeatures: 0,
        newFeatures: 0,
        updatedFeatures: 0,
        unchangedFeatures: 0,
        deactivatedFeatures: 0,
        processingTimeMs: Date.now() - startTime,
      };
    }

    const featureIdField = source.featureIdField;
    const now = new Date();

    let newCount = 0;
    let updatedCount = 0;
    let unchangedCount = 0;

    // Get all current external IDs from the snapshot
    const snapshotExternalIds = new Set<string>();

    for (const feature of rawData.features) {
      const externalId = this.getExternalId(feature, featureIdField);
      if (externalId) {
        snapshotExternalIds.add(externalId);
      }

      const propertiesHash = this.hashProperties(feature.properties);

      // Try to find existing feature (only if we have an external ID)
      let existing: GeoFeature | null = null;
      if (externalId) {
        existing = await this.featureRepository.findOne({
          where: {
            sourceId: source.id,
            externalId,
          },
        });
      }

      // Cast geometry to proper GeoJSON type
      const geometry = feature.geometry as unknown as Geometry;

      if (!existing) {
        // New feature
        const newFeature = this.featureRepository.create({
          sourceId: source.id,
          externalId,
          geometry,
          properties: feature.properties,
          propertiesHash,
          firstSeenAt: now,
          lastSeenAt: now,
          isActive: true,
          version: 1,
        });
        await this.featureRepository.save(newFeature);
        newCount++;
      } else if (!existing.propertiesHash.equals(propertiesHash)) {
        // Updated feature
        existing.geometry = geometry;
        existing.properties = feature.properties;
        existing.propertiesHash = propertiesHash;
        existing.lastSeenAt = now;
        existing.version += 1;
        existing.isActive = true;
        await this.featureRepository.save(existing);
        updatedCount++;
      } else {
        // Unchanged feature - just update lastSeenAt
        existing.lastSeenAt = now;
        existing.isActive = true;
        await this.featureRepository.save(existing);
        unchangedCount++;
      }
    }

    // Mark features not in this snapshot as inactive (removed)
    const deactivatedCount = await this.deactivateMissingFeatures(
      source.id,
      snapshotExternalIds,
      now,
    );

    const result: ExtractionResult = {
      sourceId: source.id,
      snapshotId,
      totalFeatures: rawData.features.length,
      newFeatures: newCount,
      updatedFeatures: updatedCount,
      unchangedFeatures: unchangedCount,
      deactivatedFeatures: deactivatedCount,
      processingTimeMs: Date.now() - startTime,
    };

    this.logger.log(
      `Extracted features from ${source.providerKey}: ` +
      `${newCount} new, ${updatedCount} updated, ${unchangedCount} unchanged, ${deactivatedCount} deactivated`,
    );

    return result;
  }

  /**
   * Extract features from all unprocessed snapshots for a source
   */
  async extractAllPendingSnapshots(sourceId: number): Promise<ExtractionResult[]> {
    const results: ExtractionResult[] = [];

    // Get snapshots that haven't been processed yet
    // We track this by checking if any features exist with lastSeenAt matching snapshot time
    const snapshots = await this.snapshotRepository.find({
      where: { sourceId },
      order: { snapshotTime: 'ASC' },
    });

    for (const snapshot of snapshots) {
      try {
        const result = await this.extractFromSnapshot(snapshot.id);
        results.push(result);
      } catch (error) {
        this.logger.error(`Failed to extract snapshot ${snapshot.id}: ${error}`);
      }
    }

    return results;
  }

  /**
   * Compute daily aggregate from geo_features for a specific date and source
   */
  async computeDailyAggregate(sourceId: number, date: Date): Promise<DailyAggregate> {
    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    // Count features seen on this day
    const featureCount = await this.featureRepository.count({
      where: {
        sourceId,
        isActive: true,
      },
    });

    // Count new features (first seen on this day)
    const newFeatures = await this.featureRepository.count({
      where: {
        sourceId,
        firstSeenAt: startOfDay,
      },
    });

    // Count updated features (updated but not first seen on this day)
    const updatedFeatures = await this.featureRepository
      .createQueryBuilder('f')
      .where('f.source_id = :sourceId', { sourceId })
      .andWhere('f.last_updated_at >= :startOfDay', { startOfDay })
      .andWhere('f.last_updated_at <= :endOfDay', { endOfDay })
      .andWhere('f.first_seen_at < :startOfDay', { startOfDay })
      .getCount();

    // Count removed features (last seen before this day but were active)
    const removedFeatures = await this.featureRepository
      .createQueryBuilder('f')
      .where('f.source_id = :sourceId', { sourceId })
      .andWhere('f.is_active = false')
      .andWhere('f.last_seen_at < :startOfDay', { startOfDay })
      .getCount();

    // Compute bounding box and centroid
    const bboxResult = await this.featureRepository
      .createQueryBuilder('f')
      .select('ST_Envelope(ST_Collect(f.geometry))', 'bbox')
      .addSelect('ST_Centroid(ST_Collect(f.geometry))', 'centroid')
      .where('f.source_id = :sourceId', { sourceId })
      .andWhere('f.is_active = true')
      .getRawOne();

    // Upsert daily aggregate
    let aggregate = await this.aggregateRepository.findOne({
      where: { sourceId, aggregateDate: startOfDay },
    });

    if (!aggregate) {
      aggregate = this.aggregateRepository.create({
        sourceId,
        aggregateDate: startOfDay,
      });
    }

    aggregate.featureCount = featureCount;
    aggregate.newFeatures = newFeatures;
    aggregate.updatedFeatures = updatedFeatures;
    aggregate.removedFeatures = removedFeatures;
    aggregate.bbox = bboxResult?.bbox || null;
    aggregate.centroid = bboxResult?.centroid || null;
    aggregate.statistics = {
      computedAt: new Date().toISOString(),
    };

    return this.aggregateRepository.save(aggregate);
  }

  /**
   * Get feature by external ID
   */
  async getFeatureByExternalId(
    sourceId: number,
    externalId: string,
  ): Promise<GeoFeature | null> {
    return this.featureRepository.findOne({
      where: { sourceId, externalId },
    });
  }

  /**
   * Get active features for a source
   */
  async getActiveFeatures(sourceId: number, limit = 1000): Promise<GeoFeature[]> {
    return this.featureRepository.find({
      where: { sourceId, isActive: true },
      take: limit,
      order: { lastSeenAt: 'DESC' },
    });
  }

  /**
   * Get feature history (all versions across time)
   */
  async getFeatureHistory(
    sourceId: number,
    externalId: string,
  ): Promise<{ feature: GeoFeature; snapshots: RawSnapshot[] }> {
    const feature = await this.featureRepository.findOne({
      where: { sourceId, externalId },
    });

    if (!feature) {
      throw new Error(`Feature not found: ${externalId}`);
    }

    // Get all snapshots where this feature appeared
    const snapshots = await this.snapshotRepository
      .createQueryBuilder('s')
      .where('s.source_id = :sourceId', { sourceId })
      .andWhere('s.snapshot_time >= :firstSeen', { firstSeen: feature.firstSeenAt })
      .andWhere('s.snapshot_time <= :lastSeen', { lastSeen: feature.lastSeenAt })
      .orderBy('s.snapshot_time', 'ASC')
      .getMany();

    return { feature, snapshots };
  }

  // Private helper methods

  private getExternalId(feature: GeoJSONFeature, featureIdField: string | null): string | null {
    if (!featureIdField) {
      // Generate ID from coordinates if no ID field specified
      if (feature.geometry?.coordinates) {
        const coords = JSON.stringify(feature.geometry.coordinates);
        return createHash('md5').update(coords).digest('hex').substring(0, 16);
      }
      return null;
    }

    const value = feature.properties?.[featureIdField];
    return value != null ? String(value) : null;
  }

  private hashProperties(properties: object): Buffer {
    const sorted = JSON.stringify(properties, Object.keys(properties || {}).sort());
    return createHash('sha256').update(sorted).digest();
  }

  private async deactivateMissingFeatures(
    sourceId: number,
    currentExternalIds: Set<string>,
    timestamp: Date,
  ): Promise<number> {
    if (currentExternalIds.size === 0) return 0;

    // Get active features not in current set
    const activeFeatures = await this.featureRepository.find({
      where: { sourceId, isActive: true },
      select: ['id', 'externalId'],
    });

    const toDeactivate = activeFeatures.filter(
      (f) => f.externalId && !currentExternalIds.has(f.externalId),
    );

    if (toDeactivate.length === 0) return 0;

    const ids = toDeactivate.map((f) => f.id);
    await this.featureRepository.update(
      { id: In(ids) },
      { isActive: false, lastSeenAt: timestamp },
    );

    return toDeactivate.length;
  }
}

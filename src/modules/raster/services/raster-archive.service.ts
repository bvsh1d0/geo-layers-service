import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, LessThanOrEqual, MoreThanOrEqual } from 'typeorm';
import { RasterSnapshot } from '../entities/raster-snapshot.entity';
import { EumetsatMumiProvider, EumetsatMtgProvider } from '../providers';

// Default bbox for global view (good for weather visualization)
const DEFAULT_BBOX = '-180,-90,180,90';
const DEFAULT_WIDTH = 1024;
const DEFAULT_HEIGHT = 512;

export interface RasterArchiveConfig {
  provider: string;
  layers: string[];
  bbox: string;
  width: number;
  height: number;
}

// EUMETSAT providers that support TIME parameter
const ARCHIVABLE_PROVIDERS: RasterArchiveConfig[] = [
  {
    provider: 'eumetsat-mumi',
    layers: ['natural_color', 'ir_cloud'],
    bbox: DEFAULT_BBOX,
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
  },
  {
    provider: 'eumetsat-mtg',
    layers: ['geocolor'],
    bbox: DEFAULT_BBOX,
    width: DEFAULT_WIDTH,
    height: DEFAULT_HEIGHT,
  },
];

@Injectable()
export class RasterArchiveService {
  private readonly logger = new Logger(RasterArchiveService.name);

  constructor(
    @InjectRepository(RasterSnapshot)
    private readonly snapshotRepository: Repository<RasterSnapshot>,
    private readonly eumetsatMumi: EumetsatMumiProvider,
    private readonly eumetsatMtg: EumetsatMtgProvider,
  ) {}

  /**
   * Get archivable provider configurations
   */
  getArchivableProviders(): RasterArchiveConfig[] {
    return ARCHIVABLE_PROVIDERS;
  }

  /**
   * Capture and store a snapshot for a specific date
   */
  async captureSnapshot(
    provider: string,
    layer: string,
    date: Date,
    bbox: string = DEFAULT_BBOX,
    width: number = DEFAULT_WIDTH,
    height: number = DEFAULT_HEIGHT,
  ): Promise<RasterSnapshot> {
    // Format date as ISO 8601 for WMS TIME parameter
    const timeStr = date.toISOString();

    // Check if we already have this snapshot
    const existing = await this.snapshotRepository.findOne({
      where: {
        provider,
        layer,
        capturedAt: date,
        bbox,
      },
    });

    if (existing) {
      this.logger.debug(`Snapshot already exists for ${provider}/${layer} at ${timeStr}`);
      return existing;
    }

    // Get the appropriate provider
    const rasterProvider = this.getProvider(provider);
    if (!rasterProvider) {
      throw new Error(`Unknown provider: ${provider}`);
    }

    this.logger.log(`Capturing snapshot for ${provider}/${layer} at ${timeStr}`);

    try {
      const result = await rasterProvider.fetchTileRaw(layer, {
        bbox,
        width,
        height,
        time: timeStr,
      });

      const snapshot = this.snapshotRepository.create({
        provider,
        layer,
        capturedAt: date,
        bbox,
        width,
        height,
        imageData: result.data,
        fileSizeBytes: result.data.length,
      });

      const saved = await this.snapshotRepository.save(snapshot);
      this.logger.log(
        `Saved snapshot for ${provider}/${layer}: ${result.data.length} bytes`,
      );

      return saved;
    } catch (error) {
      this.logger.error(
        `Failed to capture ${provider}/${layer} at ${timeStr}: ${error}`,
      );
      throw error;
    }
  }

  /**
   * Capture daily snapshots for all configured providers
   */
  async captureDailySnapshots(date: Date = new Date()): Promise<{
    success: number;
    failed: number;
    results: Array<{ provider: string; layer: string; success: boolean; error?: string }>;
  }> {
    const results: Array<{ provider: string; layer: string; success: boolean; error?: string }> = [];
    let success = 0;
    let failed = 0;

    // Normalize date to noon UTC for consistent daily snapshots
    const snapshotDate = new Date(date);
    snapshotDate.setUTCHours(12, 0, 0, 0);

    for (const config of ARCHIVABLE_PROVIDERS) {
      for (const layer of config.layers) {
        try {
          await this.captureSnapshot(
            config.provider,
            layer,
            snapshotDate,
            config.bbox,
            config.width,
            config.height,
          );
          results.push({ provider: config.provider, layer, success: true });
          success++;
        } catch (error) {
          results.push({
            provider: config.provider,
            layer,
            success: false,
            error: error instanceof Error ? error.message : String(error),
          });
          failed++;
        }
      }
    }

    return { success, failed, results };
  }

  /**
   * Get historical snapshot for a specific date
   */
  async getSnapshot(
    provider: string,
    layer: string,
    date: Date,
  ): Promise<RasterSnapshot | null> {
    // Look for snapshot on the same day
    const startOfDay = new Date(date);
    startOfDay.setUTCHours(0, 0, 0, 0);
    const endOfDay = new Date(date);
    endOfDay.setUTCHours(23, 59, 59, 999);

    return this.snapshotRepository.findOne({
      where: {
        provider,
        layer,
        capturedAt: Between(startOfDay, endOfDay),
      },
      order: { capturedAt: 'DESC' },
    });
  }

  /**
   * Get available dates for a provider/layer
   */
  async getAvailableDates(
    provider: string,
    layer: string,
    startDate?: Date,
    endDate?: Date,
  ): Promise<string[]> {
    const query = this.snapshotRepository
      .createQueryBuilder('snapshot')
      .select("DISTINCT DATE(snapshot.captured_at AT TIME ZONE 'UTC')", 'date')
      .where('snapshot.provider = :provider', { provider })
      .andWhere('snapshot.layer = :layer', { layer });

    if (startDate) {
      query.andWhere('snapshot.captured_at >= :startDate', { startDate });
    }
    if (endDate) {
      query.andWhere('snapshot.captured_at <= :endDate', { endDate });
    }

    query.orderBy('date', 'DESC');

    const results = await query.getRawMany();
    return results.map((r) => r.date);
  }

  /**
   * Get snapshot image data
   */
  async getSnapshotImage(
    provider: string,
    layer: string,
    date: Date,
  ): Promise<{ data: Buffer; contentType: string }> {
    const snapshot = await this.getSnapshot(provider, layer, date);

    if (!snapshot) {
      throw new NotFoundException(
        `No snapshot found for ${provider}/${layer} on ${date.toISOString().split('T')[0]}`,
      );
    }

    if (!snapshot.imageData) {
      throw new NotFoundException(`Snapshot exists but has no image data`);
    }

    return {
      data: snapshot.imageData,
      contentType: 'image/png',
    };
  }

  /**
   * Backfill historical data for a date range
   */
  async backfillHistory(
    provider: string,
    layer: string,
    startDate: Date,
    endDate: Date,
    config?: Partial<RasterArchiveConfig>,
  ): Promise<{
    total: number;
    success: number;
    failed: number;
    skipped: number;
  }> {
    const bbox = config?.bbox || DEFAULT_BBOX;
    const width = config?.width || DEFAULT_WIDTH;
    const height = config?.height || DEFAULT_HEIGHT;

    let total = 0;
    let success = 0;
    let failed = 0;
    let skipped = 0;

    const current = new Date(startDate);
    current.setUTCHours(12, 0, 0, 0);

    while (current <= endDate) {
      total++;

      // Check if we already have this date
      const existing = await this.getSnapshot(provider, layer, current);
      if (existing) {
        skipped++;
        current.setDate(current.getDate() + 1);
        continue;
      }

      try {
        await this.captureSnapshot(provider, layer, current, bbox, width, height);
        success++;
        this.logger.log(`Backfilled ${provider}/${layer} for ${current.toISOString().split('T')[0]}`);
      } catch (error) {
        failed++;
        this.logger.error(
          `Failed to backfill ${provider}/${layer} for ${current.toISOString().split('T')[0]}: ${error}`,
        );
      }

      // Small delay to avoid overwhelming the API
      await new Promise((resolve) => setTimeout(resolve, 500));
      current.setDate(current.getDate() + 1);
    }

    return { total, success, failed, skipped };
  }

  /**
   * Get storage statistics
   */
  async getStorageStats(): Promise<{
    totalSnapshots: number;
    totalSizeBytes: number;
    byProvider: Record<string, { count: number; sizeBytes: number }>;
    oldestSnapshot?: Date;
    newestSnapshot?: Date;
  }> {
    const stats = await this.snapshotRepository
      .createQueryBuilder('snapshot')
      .select('snapshot.provider', 'provider')
      .addSelect('COUNT(*)', 'count')
      .addSelect('SUM(snapshot.file_size_bytes)', 'sizeBytes')
      .groupBy('snapshot.provider')
      .getRawMany();

    const byProvider: Record<string, { count: number; sizeBytes: number }> = {};
    let totalSnapshots = 0;
    let totalSizeBytes = 0;

    for (const stat of stats) {
      byProvider[stat.provider] = {
        count: parseInt(stat.count, 10),
        sizeBytes: parseInt(stat.sizeBytes, 10) || 0,
      };
      totalSnapshots += parseInt(stat.count, 10);
      totalSizeBytes += parseInt(stat.sizeBytes, 10) || 0;
    }

    const oldest = await this.snapshotRepository.findOne({
      order: { capturedAt: 'ASC' },
    });
    const newest = await this.snapshotRepository.findOne({
      order: { capturedAt: 'DESC' },
    });

    return {
      totalSnapshots,
      totalSizeBytes,
      byProvider,
      oldestSnapshot: oldest?.capturedAt,
      newestSnapshot: newest?.capturedAt,
    };
  }

  private getProvider(provider: string) {
    switch (provider) {
      case 'eumetsat-mumi':
        return this.eumetsatMumi;
      case 'eumetsat-mtg':
        return this.eumetsatMtg;
      default:
        return null;
    }
  }
}

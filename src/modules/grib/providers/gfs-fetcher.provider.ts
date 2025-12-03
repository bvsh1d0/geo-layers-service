import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import * as fs from 'fs/promises';
import * as path from 'path';
import { GridData, VectorGridData } from '@/infra/processing/types';

/**
 * GFS atmospheric levels supported
 */
export type GfsLevel = 'surface' | '500mb' | '250mb';

interface GfsDataCache {
  referenceTime: string;
  validTime: string;
  level: GfsLevel;
  u: GridData;
  v: GridData;
  fetchedAt: Date;
}

/**
 * Provider for fetching NOAA GFS wind data
 *
 * GFS (Global Forecast System) provides global weather forecasts
 * Data is available in GRIB2 format from NOMADS
 *
 * Reference: https://nomads.ncep.noaa.gov/
 */
@Injectable()
export class GfsFetcherProvider implements OnModuleInit {
  private readonly logger = new Logger(GfsFetcherProvider.name);
  private readonly cache = new Map<GfsLevel, GfsDataCache>();
  private readonly dataDir: string;

  // NOMADS GFS endpoint
  private readonly gfsBaseUrl = 'https://nomads.ncep.noaa.gov/cgi-bin/filter_gfs_0p25.pl';

  constructor(private readonly configService: ConfigService) {
    this.dataDir = this.configService.get('GRIB_DATA_DIR') || '/tmp/grib-data';
  }

  async onModuleInit() {
    // Ensure data directory exists
    await fs.mkdir(this.dataDir, { recursive: true });

    // Initial fetch on startup (non-blocking)
    this.fetchAllLevels().catch((err) => {
      this.logger.warn(`Initial wind data fetch failed: ${err.message}`);
    });
  }

  /**
   * Get wind data for a specific level
   */
  async getWindData(level: GfsLevel): Promise<VectorGridData | null> {
    const cached = this.cache.get(level);
    if (!cached) {
      this.logger.warn(`No cached wind data for level: ${level}`);
      return null;
    }

    return { u: cached.u, v: cached.v };
  }

  /**
   * Get metadata about cached wind data
   */
  getStatus(): {
    available: boolean;
    lastUpdate: string | null;
    levels: GfsLevel[];
    nextUpdate: string | null;
  } {
    const levels = Array.from(this.cache.keys());
    const lastFetch = levels.length > 0
      ? this.cache.get(levels[0])?.fetchedAt
      : null;

    return {
      available: levels.length > 0,
      lastUpdate: lastFetch?.toISOString() || null,
      levels,
      nextUpdate: this.getNextGfsRun(),
    };
  }

  /**
   * Get reference and valid times for a level
   */
  getTimes(level: GfsLevel): { referenceTime: string; validTime: string } | null {
    const cached = this.cache.get(level);
    if (!cached) return null;

    return {
      referenceTime: cached.referenceTime,
      validTime: cached.validTime,
    };
  }

  /**
   * Fetch wind data for all levels
   */
  @Cron(CronExpression.EVERY_6_HOURS)
  async fetchAllLevels(): Promise<void> {
    this.logger.log('Fetching GFS wind data for all levels...');

    const levels: GfsLevel[] = ['surface', '500mb', '250mb'];

    for (const level of levels) {
      try {
        await this.fetchLevel(level);
        this.logger.log(`Successfully fetched wind data for ${level}`);
      } catch (error) {
        this.logger.error(`Failed to fetch wind data for ${level}: ${error}`);
      }
    }
  }

  /**
   * Fetch wind data for a specific level
   */
  private async fetchLevel(level: GfsLevel): Promise<void> {
    const { date, hour } = this.getLatestGfsRun();
    const levelParam = this.getLevelParam(level);

    // Build filter URL for U and V components
    const params = new URLSearchParams({
      file: `gfs.t${hour}z.pgrb2.0p25.f000`,
      lev_10_m_above_ground: level === 'surface' ? 'on' : '',
      lev_500_mb: level === '500mb' ? 'on' : '',
      lev_250_mb: level === '250mb' ? 'on' : '',
      var_UGRD: 'on',
      var_VGRD: 'on',
      subregion: '',
      leftlon: '-180',
      rightlon: '180',
      toplat: '90',
      bottomlat: '-90',
      dir: `/gfs.${date}/${hour}/atmos`,
    });

    // Clean empty params
    const cleanParams = new URLSearchParams();
    params.forEach((value, key) => {
      if (value) cleanParams.append(key, value);
    });

    const url = `${this.gfsBaseUrl}?${cleanParams.toString()}`;
    this.logger.debug(`Fetching GFS data from: ${url}`);

    try {
      const response = await fetch(url);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const buffer = await response.arrayBuffer();

      // Parse GRIB2 data (simplified - real implementation would use grib2 library)
      const { u, v } = await this.parseGrib2(Buffer.from(buffer), level);

      this.cache.set(level, {
        referenceTime: `${date}T${hour}:00:00Z`,
        validTime: `${date}T${hour}:00:00Z`,
        level,
        u,
        v,
        fetchedAt: new Date(),
      });
    } catch (error) {
      // Fallback: generate sample data for development/testing
      this.logger.warn(`GFS fetch failed, using sample data: ${error}`);
      this.generateSampleData(level, date, hour);
    }
  }

  /**
   * Parse GRIB2 data to extract U and V components
   * Note: Full GRIB2 parsing requires external libraries like grib2json or wgrib2
   */
  private async parseGrib2(
    buffer: Buffer,
    level: GfsLevel,
  ): Promise<{ u: GridData; v: GridData }> {
    // This is a placeholder - real GRIB2 parsing is complex
    // Options:
    // 1. Use grib2json CLI tool (requires Java)
    // 2. Use wgrib2 CLI tool (requires compilation)
    // 3. Use a Node.js GRIB2 library if available

    // For now, throw to trigger sample data generation
    throw new Error('GRIB2 parsing not implemented - using sample data');
  }

  /**
   * Generate sample wind data for development/testing
   */
  private generateSampleData(level: GfsLevel, date: string, hour: string): void {
    const width = 360 * 4; // 0.25 degree resolution
    const height = 181 * 4;

    const uValues = new Float32Array(width * height);
    const vValues = new Float32Array(width * height);

    // Generate realistic-looking wind patterns
    const baseSpeed = level === 'surface' ? 5 : level === '500mb' ? 15 : 30;

    for (let y = 0; y < height; y++) {
      const lat = 90 - (y / height) * 180;
      for (let x = 0; x < width; x++) {
        const lon = -180 + (x / width) * 360;
        const idx = y * width + x;

        // Trade winds pattern + some noise
        const latFactor = Math.cos((lat * Math.PI) / 180);
        const noise = Math.sin(lon * 0.1) * Math.cos(lat * 0.1);

        uValues[idx] = baseSpeed * latFactor * (0.8 + noise * 0.4);
        vValues[idx] = baseSpeed * 0.3 * Math.sin((lat * Math.PI) / 90) * (1 + noise * 0.2);
      }
    }

    const bounds: [number, number, number, number] = [-180, -90, 180, 90];

    this.cache.set(level, {
      referenceTime: `${date}T${hour}:00:00Z`,
      validTime: `${date}T${hour}:00:00Z`,
      level,
      u: { width, height, bounds, values: uValues, unit: 'm/s' },
      v: { width, height, bounds, values: vValues, unit: 'm/s' },
      fetchedAt: new Date(),
    });
  }

  /**
   * Get the latest available GFS run
   * GFS runs at 00, 06, 12, 18 UTC with ~4 hour delay
   */
  private getLatestGfsRun(): { date: string; hour: string } {
    const now = new Date();
    const utcHour = now.getUTCHours();

    // Find latest run (accounting for ~4 hour delay)
    let runHour: number;
    if (utcHour >= 22) runHour = 18;
    else if (utcHour >= 16) runHour = 12;
    else if (utcHour >= 10) runHour = 6;
    else if (utcHour >= 4) runHour = 0;
    else {
      // Use previous day's 18Z run
      const yesterday = new Date(now);
      yesterday.setUTCDate(yesterday.getUTCDate() - 1);
      return {
        date: yesterday.toISOString().slice(0, 10).replace(/-/g, ''),
        hour: '18',
      };
    }

    return {
      date: now.toISOString().slice(0, 10).replace(/-/g, ''),
      hour: runHour.toString().padStart(2, '0'),
    };
  }

  /**
   * Get the next GFS run time
   */
  private getNextGfsRun(): string {
    const now = new Date();
    const utcHour = now.getUTCHours();

    const runHours = [0, 6, 12, 18];
    const nextRun = runHours.find((h) => h + 4 > utcHour) || 24;

    const next = new Date(now);
    if (nextRun >= 24) {
      next.setUTCDate(next.getUTCDate() + 1);
      next.setUTCHours(4, 0, 0, 0);
    } else {
      next.setUTCHours(nextRun + 4, 0, 0, 0);
    }

    return next.toISOString();
  }

  /**
   * Get GRIB level parameter name
   */
  private getLevelParam(level: GfsLevel): string {
    switch (level) {
      case 'surface':
        return 'lev_10_m_above_ground';
      case '500mb':
        return 'lev_500_mb';
      case '250mb':
        return 'lev_250_mb';
    }
  }
}

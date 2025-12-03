import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import * as crypto from 'crypto';
import { MonitoredLocation } from '../entities/monitored-location.entity';
import { WeatherCache } from '../entities/weather-cache.entity';
import { OpenMeteoArchiveProvider } from '../providers/open-meteo-archive.provider';

// Default daily variables to fetch
const DEFAULT_DAILY_VARIABLES = [
  'temperature_2m_max',
  'temperature_2m_min',
  'temperature_2m_mean',
  'precipitation_sum',
  'rain_sum',
  'wind_speed_10m_max',
  'weather_code',
];

// Default hourly variables (subset for storage efficiency)
const DEFAULT_HOURLY_VARIABLES = [
  'temperature_2m',
  'precipitation',
  'relative_humidity_2m',
  'wind_speed_10m',
  'weather_code',
];

export interface CreateLocationDto {
  name: string;
  latitude: number;
  longitude: number;
  sourceType?: string;
  sourceId?: string;
}

export interface WeatherQueryParams {
  startDate: string;
  endDate: string;
  includeHourly?: boolean;
}

@Injectable()
export class WeatherCacheService {
  private readonly logger = new Logger(WeatherCacheService.name);

  constructor(
    @InjectRepository(MonitoredLocation)
    private readonly locationRepository: Repository<MonitoredLocation>,
    @InjectRepository(WeatherCache)
    private readonly cacheRepository: Repository<WeatherCache>,
    private readonly archiveProvider: OpenMeteoArchiveProvider,
  ) {}

  // ==================== LOCATION MANAGEMENT ====================

  /**
   * Get all monitored locations
   */
  async getLocations(activeOnly: boolean = true): Promise<MonitoredLocation[]> {
    const where = activeOnly ? { isActive: true } : {};
    return this.locationRepository.find({ where, order: { name: 'ASC' } });
  }

  /**
   * Get location by key
   */
  async getLocationByKey(locationKey: string): Promise<MonitoredLocation | null> {
    return this.locationRepository.findOne({ where: { locationKey } });
  }

  /**
   * Create a new monitored location
   */
  async createLocation(dto: CreateLocationDto): Promise<MonitoredLocation> {
    // Generate location key from coordinates
    const locationKey = `lat_${dto.latitude.toFixed(4)}_lon_${dto.longitude.toFixed(4)}`;

    // Check if already exists
    const existing = await this.getLocationByKey(locationKey);
    if (existing) {
      this.logger.debug(`Location already exists: ${locationKey}`);
      return existing;
    }

    const location = this.locationRepository.create({
      name: dto.name,
      locationKey,
      latitude: dto.latitude,
      longitude: dto.longitude,
      sourceType: dto.sourceType || null,
      sourceId: dto.sourceId || null,
      isActive: true,
    });

    return this.locationRepository.save(location);
  }

  /**
   * Deactivate a location (soft delete)
   */
  async deactivateLocation(locationKey: string): Promise<void> {
    await this.locationRepository.update(
      { locationKey },
      { isActive: false },
    );
  }

  // ==================== WEATHER DATA CACHE ====================

  /**
   * Get cached weather data for a location and date range
   */
  async getCachedData(
    locationKey: string,
    params: WeatherQueryParams,
  ): Promise<{
    location: MonitoredLocation;
    data: WeatherCache[];
    coverage: { total: number; cached: number; missing: string[] };
  }> {
    const location = await this.getLocationByKey(locationKey);
    if (!location) {
      throw new NotFoundException(`Location not found: ${locationKey}`);
    }

    const startDate = new Date(params.startDate);
    const endDate = new Date(params.endDate);

    const cached = await this.cacheRepository.find({
      where: {
        locationId: location.id,
        date: Between(startDate, endDate),
      },
      order: { date: 'ASC' },
    });

    // Calculate coverage
    const cachedDates = new Set(cached.map((c) => c.date.toISOString().split('T')[0]));
    const missing: string[] = [];
    const current = new Date(startDate);
    let totalDays = 0;

    while (current <= endDate) {
      totalDays++;
      const dateStr = current.toISOString().split('T')[0];
      if (!cachedDates.has(dateStr)) {
        missing.push(dateStr);
      }
      current.setDate(current.getDate() + 1);
    }

    return {
      location,
      data: cached,
      coverage: {
        total: totalDays,
        cached: cached.length,
        missing,
      },
    };
  }

  /**
   * Fetch and cache weather data for a specific date
   */
  async fetchAndCacheDate(
    location: MonitoredLocation,
    date: Date,
    includeHourly: boolean = false,
  ): Promise<WeatherCache> {
    const dateStr = date.toISOString().split('T')[0];

    // Check if already cached
    const existing = await this.cacheRepository.findOne({
      where: {
        locationId: location.id,
        date,
      },
    });

    if (existing) {
      this.logger.debug(`Already cached: ${location.locationKey} ${dateStr}`);
      return existing;
    }

    this.logger.log(`Fetching weather data for ${location.locationKey} on ${dateStr}`);

    try {
      const response = await this.archiveProvider.getArchiveData({
        latitude: Number(location.latitude),
        longitude: Number(location.longitude),
        startDate: dateStr,
        endDate: dateStr,
        daily: DEFAULT_DAILY_VARIABLES,
        hourly: includeHourly ? DEFAULT_HOURLY_VARIABLES : undefined,
      });

      // Create hash for change detection
      const dataHash = crypto
        .createHash('sha256')
        .update(JSON.stringify({ daily: response.daily, hourly: response.hourly }))
        .digest('hex');

      const cache = this.cacheRepository.create({
        locationId: location.id,
        date,
        dailyData: response.daily || null,
        hourlyData: response.hourly || null,
        dataHash,
        fetchedAt: new Date(),
      });

      return this.cacheRepository.save(cache);
    } catch (error) {
      this.logger.error(
        `Failed to fetch weather for ${location.locationKey} on ${dateStr}: ${error}`,
      );
      throw error;
    }
  }

  /**
   * Fetch weather data for all active locations for yesterday
   */
  async fetchDailyForAllLocations(): Promise<{
    success: number;
    failed: number;
    results: Array<{ location: string; success: boolean; error?: string }>;
  }> {
    const locations = await this.getLocations(true);
    const results: Array<{ location: string; success: boolean; error?: string }> = [];
    let success = 0;
    let failed = 0;

    // Fetch for yesterday (data is complete)
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setUTCHours(0, 0, 0, 0);

    for (const location of locations) {
      try {
        await this.fetchAndCacheDate(location, yesterday);
        results.push({ location: location.locationKey, success: true });
        success++;
      } catch (error) {
        results.push({
          location: location.locationKey,
          success: false,
          error: error instanceof Error ? error.message : String(error),
        });
        failed++;
      }

      // Small delay to avoid rate limiting
      await new Promise((resolve) => setTimeout(resolve, 200));
    }

    return { success, failed, results };
  }

  /**
   * Backfill weather data for a location over a date range
   */
  async backfillLocation(
    locationKey: string,
    startDate: Date,
    endDate: Date,
    includeHourly: boolean = false,
  ): Promise<{
    total: number;
    success: number;
    failed: number;
    skipped: number;
  }> {
    const location = await this.getLocationByKey(locationKey);
    if (!location) {
      throw new NotFoundException(`Location not found: ${locationKey}`);
    }

    let total = 0;
    let success = 0;
    let failed = 0;
    let skipped = 0;

    const current = new Date(startDate);
    current.setUTCHours(0, 0, 0, 0);

    while (current <= endDate) {
      total++;

      // Check if already cached
      const existing = await this.cacheRepository.findOne({
        where: {
          locationId: location.id,
          date: current,
        },
      });

      if (existing) {
        skipped++;
        current.setDate(current.getDate() + 1);
        continue;
      }

      try {
        await this.fetchAndCacheDate(location, new Date(current), includeHourly);
        success++;
        this.logger.log(`Backfilled ${locationKey} for ${current.toISOString().split('T')[0]}`);
      } catch (error) {
        failed++;
        this.logger.error(
          `Failed to backfill ${locationKey} for ${current.toISOString().split('T')[0]}: ${error}`,
        );
      }

      // Rate limiting
      await new Promise((resolve) => setTimeout(resolve, 300));
      current.setDate(current.getDate() + 1);
    }

    return { total, success, failed, skipped };
  }

  // ==================== STATISTICS ====================

  /**
   * Get cache statistics
   */
  async getStats(): Promise<{
    totalLocations: number;
    activeLocations: number;
    totalCacheEntries: number;
    oldestEntry?: Date;
    newestEntry?: Date;
    byLocation: Array<{ locationKey: string; name: string; entryCount: number }>;
  }> {
    const totalLocations = await this.locationRepository.count();
    const activeLocations = await this.locationRepository.count({ where: { isActive: true } });
    const totalCacheEntries = await this.cacheRepository.count();

    const oldest = await this.cacheRepository.findOne({ order: { date: 'ASC' } });
    const newest = await this.cacheRepository.findOne({ order: { date: 'DESC' } });

    const byLocationRaw = await this.cacheRepository
      .createQueryBuilder('cache')
      .select('cache.location_id', 'locationId')
      .addSelect('COUNT(*)', 'count')
      .groupBy('cache.location_id')
      .getRawMany();

    const locations = await this.locationRepository.find();
    const locationMap = new Map(locations.map((l) => [l.id, l]));

    const byLocation = byLocationRaw.map((row) => {
      const loc = locationMap.get(row.locationId);
      return {
        locationKey: loc?.locationKey || row.locationId,
        name: loc?.name || 'Unknown',
        entryCount: parseInt(row.count, 10),
      };
    });

    return {
      totalLocations,
      activeLocations,
      totalCacheEntries,
      oldestEntry: oldest?.date,
      newestEntry: newest?.date,
      byLocation,
    };
  }
}

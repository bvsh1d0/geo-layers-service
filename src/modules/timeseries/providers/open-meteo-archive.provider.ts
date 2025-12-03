import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';

export interface ArchiveQueryParams {
  latitude: number;
  longitude: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  hourly?: string[]; // e.g., ['temperature_2m', 'precipitation']
  daily?: string[]; // e.g., ['temperature_2m_max', 'temperature_2m_min']
  timezone?: string;
}

export interface ArchiveResponse {
  latitude: number;
  longitude: number;
  generationtime_ms: number;
  utc_offset_seconds: number;
  timezone: string;
  timezone_abbreviation: string;
  hourly?: {
    time: string[];
    [key: string]: number[] | string[];
  };
  daily?: {
    time: string[];
    [key: string]: number[] | string[];
  };
  hourly_units?: Record<string, string>;
  daily_units?: Record<string, string>;
}

@Injectable()
export class OpenMeteoArchiveProvider {
  private readonly logger = new Logger(OpenMeteoArchiveProvider.name);
  private static readonly BASE_URL = 'https://archive-api.open-meteo.com/v1/archive';
  private readonly cacheTtl = 3600; // 1 hour (historical data doesn't change)

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService<Env, true>,
    private readonly cacheService: CacheService,
  ) {}

  async getArchiveData(params: ArchiveQueryParams): Promise<ArchiveResponse> {
    const cacheKey = this.buildCacheKey(params);

    const cached = await this.cacheService.get<ArchiveResponse>(cacheKey);
    if (cached) {
      this.logger.debug('Cache hit for archive data');
      return cached;
    }

    const url = this.buildUrl(params);
    this.logger.debug(`Fetching archive data: ${url}`);

    const response = await firstValueFrom(
      this.httpService.get<ArchiveResponse>(url, { timeout: 30000 }),
    );

    await this.cacheService.set(cacheKey, response.data, this.cacheTtl);
    return response.data;
  }

  getAvailableVariables() {
    return {
      hourly: [
        'temperature_2m',
        'relative_humidity_2m',
        'dew_point_2m',
        'apparent_temperature',
        'precipitation',
        'rain',
        'snowfall',
        'snow_depth',
        'weather_code',
        'pressure_msl',
        'surface_pressure',
        'cloud_cover',
        'et0_fao_evapotranspiration',
        'vapour_pressure_deficit',
        'wind_speed_10m',
        'wind_speed_100m',
        'wind_direction_10m',
        'wind_direction_100m',
        'wind_gusts_10m',
        'soil_temperature_0_to_7cm',
        'soil_moisture_0_to_7cm',
      ],
      daily: [
        'weather_code',
        'temperature_2m_max',
        'temperature_2m_min',
        'temperature_2m_mean',
        'apparent_temperature_max',
        'apparent_temperature_min',
        'apparent_temperature_mean',
        'sunrise',
        'sunset',
        'daylight_duration',
        'precipitation_sum',
        'rain_sum',
        'snowfall_sum',
        'precipitation_hours',
        'wind_speed_10m_max',
        'wind_gusts_10m_max',
        'wind_direction_10m_dominant',
        'shortwave_radiation_sum',
        'et0_fao_evapotranspiration',
      ],
    };
  }

  private buildUrl(params: ArchiveQueryParams): string {
    const queryParams = new URLSearchParams({
      latitude: params.latitude.toString(),
      longitude: params.longitude.toString(),
      start_date: params.startDate,
      end_date: params.endDate,
      timezone: params.timezone || 'auto',
    });

    if (params.hourly?.length) {
      queryParams.set('hourly', params.hourly.join(','));
    }
    if (params.daily?.length) {
      queryParams.set('daily', params.daily.join(','));
    }

    return `${OpenMeteoArchiveProvider.BASE_URL}?${queryParams.toString()}`;
  }

  private buildCacheKey(params: ArchiveQueryParams): string {
    const key = `timeseries:archive:${params.latitude}:${params.longitude}:${params.startDate}:${params.endDate}`;
    return key;
  }
}

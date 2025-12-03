import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';

export interface MarineQueryParams {
  latitude: number;
  longitude: number;
  hourly?: string[];
  daily?: string[];
  forecastDays?: number;
  pastDays?: number;
  timezone?: string;
}

export interface MarineResponse {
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
export class OpenMeteoMarineProvider {
  private readonly logger = new Logger(OpenMeteoMarineProvider.name);
  private static readonly BASE_URL = 'https://marine-api.open-meteo.com/v1/marine';
  private readonly cacheTtl = 1800; // 30 min (forecast data updates)

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService<Env, true>,
    private readonly cacheService: CacheService,
  ) {}

  async getMarineData(params: MarineQueryParams): Promise<MarineResponse> {
    const cacheKey = this.buildCacheKey(params);

    const cached = await this.cacheService.get<MarineResponse>(cacheKey);
    if (cached) {
      this.logger.debug('Cache hit for marine data');
      return cached;
    }

    const url = this.buildUrl(params);
    this.logger.debug(`Fetching marine data: ${url}`);

    const response = await firstValueFrom(
      this.httpService.get<MarineResponse>(url, { timeout: 30000 }),
    );

    await this.cacheService.set(cacheKey, response.data, this.cacheTtl);
    return response.data;
  }

  getAvailableVariables() {
    return {
      hourly: [
        'wave_height',
        'wave_direction',
        'wave_period',
        'wind_wave_height',
        'wind_wave_direction',
        'wind_wave_period',
        'wind_wave_peak_period',
        'swell_wave_height',
        'swell_wave_direction',
        'swell_wave_period',
        'swell_wave_peak_period',
        'ocean_current_velocity',
        'ocean_current_direction',
      ],
      daily: [
        'wave_height_max',
        'wave_direction_dominant',
        'wave_period_max',
        'wind_wave_height_max',
        'wind_wave_direction_dominant',
        'wind_wave_period_max',
        'wind_wave_peak_period_max',
        'swell_wave_height_max',
        'swell_wave_direction_dominant',
        'swell_wave_period_max',
        'swell_wave_peak_period_max',
      ],
    };
  }

  private buildUrl(params: MarineQueryParams): string {
    const queryParams = new URLSearchParams({
      latitude: params.latitude.toString(),
      longitude: params.longitude.toString(),
      timezone: params.timezone || 'auto',
    });

    if (params.forecastDays) {
      queryParams.set('forecast_days', params.forecastDays.toString());
    }
    if (params.pastDays) {
      queryParams.set('past_days', params.pastDays.toString());
    }
    if (params.hourly?.length) {
      queryParams.set('hourly', params.hourly.join(','));
    }
    if (params.daily?.length) {
      queryParams.set('daily', params.daily.join(','));
    }

    return `${OpenMeteoMarineProvider.BASE_URL}?${queryParams.toString()}`;
  }

  private buildCacheKey(params: MarineQueryParams): string {
    return `timeseries:marine:${params.latitude}:${params.longitude}:${params.forecastDays || 7}`;
  }
}

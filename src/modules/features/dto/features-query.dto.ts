import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import { IsString, IsOptional, IsDateString, IsNumber, Min, Max, IsBoolean } from 'class-validator';

/**
 * Providers that have snapshot persistence enabled
 */
export const SAVED_PROVIDERS = [
  'volcanoes',
  'active-volcanoes',
  'earthquakes',
  'wildfires',
  'active-storms',
  'recent-storms',
  'buoys-recent',
  'buoys-latest',
  'nws-weather-stations',
  'azos-weather-network',
  'wis2-stations',
] as const;

export type SavedProvider = (typeof SAVED_PROVIDERS)[number];

/**
 * Map URL-friendly names to database provider keys
 */
export const PROVIDER_KEY_MAP: Record<SavedProvider, string> = {
  'volcanoes': 'VOLCANOES',
  'active-volcanoes': 'ACTIVE_VOLCANOES',
  'earthquakes': 'EARTHQUAKES',
  'wildfires': 'WILDFIRES',
  'active-storms': 'ACTIVE_STORMS',
  'recent-storms': 'RECENT_STORMS',
  'buoys-recent': 'BUOYS_RECENT',
  'buoys-latest': 'BUOYS_LATEST',
  'nws-weather-stations': 'NWS_WEATHER_STATIONS',
  'azos-weather-network': 'AZOS_WEATHER_NETWORK',
  'wis2-stations': 'WIS2_STATIONS',
};

export class FeaturesQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by specific date (YYYY-MM-DD). Returns features active on that date.',
    example: '2024-12-01',
  })
  @IsOptional()
  @IsDateString()
  date?: string;

  @ApiPropertyOptional({
    description: 'Only return active features (default: true)',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  active?: boolean;

  @ApiPropertyOptional({
    description: 'Maximum number of features to return',
    example: 1000,
    minimum: 1,
    maximum: 10000,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10000)
  @Type(() => Number)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Offset for pagination',
    example: 0,
    minimum: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Type(() => Number)
  offset?: number;

  @ApiPropertyOptional({
    description: 'Bounding box filter: minLon,minLat,maxLon,maxLat',
    example: '-125,24,-66,50',
  })
  @IsOptional()
  @IsString()
  bbox?: string;
}

export class StatsQueryDto {
  @ApiPropertyOptional({
    description: 'Start date for statistics (YYYY-MM-DD)',
    example: '2024-11-01',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'End date for statistics (YYYY-MM-DD)',
    example: '2024-12-01',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;
}

export class FeatureHistoryDto {
  @ApiPropertyOptional({
    description: 'Include all versions of the feature',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  includeHistory?: boolean;
}

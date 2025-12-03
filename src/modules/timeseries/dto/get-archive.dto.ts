import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsString, IsOptional, IsArray, Matches } from 'class-validator';
import { Type, Transform } from 'class-transformer';

export class GetArchiveDto {
  @ApiProperty({ description: 'Latitude', example: 52.52 })
  @Type(() => Number)
  @IsNumber()
  latitude: number;

  @ApiProperty({ description: 'Longitude', example: 13.41 })
  @Type(() => Number)
  @IsNumber()
  longitude: number;

  @ApiProperty({ description: 'Start date (YYYY-MM-DD)', example: '2024-01-01' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startDate: string;

  @ApiProperty({ description: 'End date (YYYY-MM-DD)', example: '2024-01-31' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endDate: string;

  @ApiPropertyOptional({
    description: 'Hourly variables',
    example: ['temperature_2m', 'precipitation'],
    isArray: true,
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.split(',') : value))
  @IsArray()
  @IsString({ each: true })
  hourly?: string[];

  @ApiPropertyOptional({
    description: 'Daily variables',
    example: ['temperature_2m_max', 'temperature_2m_min'],
    isArray: true,
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.split(',') : value))
  @IsArray()
  @IsString({ each: true })
  daily?: string[];

  @ApiPropertyOptional({ description: 'Timezone', default: 'auto' })
  @IsOptional()
  @IsString()
  timezone?: string;
}

export class GetMarineDto {
  @ApiProperty({ description: 'Latitude', example: 54.32 })
  @Type(() => Number)
  @IsNumber()
  latitude: number;

  @ApiProperty({ description: 'Longitude', example: 10.13 })
  @Type(() => Number)
  @IsNumber()
  longitude: number;

  @ApiPropertyOptional({
    description: 'Hourly variables',
    example: ['wave_height', 'wave_direction'],
    isArray: true,
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.split(',') : value))
  @IsArray()
  @IsString({ each: true })
  hourly?: string[];

  @ApiPropertyOptional({
    description: 'Daily variables',
    example: ['wave_height_max'],
    isArray: true,
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.split(',') : value))
  @IsArray()
  @IsString({ each: true })
  daily?: string[];

  @ApiPropertyOptional({ description: 'Forecast days (1-16)', default: 7 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  forecastDays?: number;

  @ApiPropertyOptional({ description: 'Past days (0-92)', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  pastDays?: number;

  @ApiPropertyOptional({ description: 'Timezone', default: 'auto' })
  @IsOptional()
  @IsString()
  timezone?: string;
}

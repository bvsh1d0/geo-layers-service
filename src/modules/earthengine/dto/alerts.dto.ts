import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsArray, IsString, IsDateString } from 'class-validator';
import { Transform } from 'class-transformer';

export class AlertQueryDto {
  @ApiPropertyOptional({
    description: 'Only show confirmed/high-confidence alerts',
    example: true,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  confirmed?: boolean;

  @ApiPropertyOptional({
    description: 'Polygon coordinates as JSON array [[lng, lat], ...]',
    example: '[[-73.9857, 40.7484], [-73.9857, 40.7584], [-73.9757, 40.7584], [-73.9757, 40.7484], [-73.9857, 40.7484]]',
  })
  @IsOptional()
  @IsArray()
  @Transform(({ value }) => (typeof value === 'string' ? JSON.parse(value) : value))
  geometry?: number[][];
}

export class DistAlertQueryDto {
  @ApiProperty({
    description: 'Start date for alert filtering (YYYY-MM-DD)',
    example: '2024-01-01',
  })
  @IsDateString()
  startDate: string;

  @ApiProperty({
    description: 'End date for alert filtering (YYYY-MM-DD)',
    example: '2024-12-31',
  })
  @IsDateString()
  endDate: string;

  @ApiPropertyOptional({
    description: 'Polygon coordinates as JSON array [[lng, lat], ...]',
  })
  @IsOptional()
  @IsArray()
  @Transform(({ value }) => (typeof value === 'string' ? JSON.parse(value) : value))
  geometry?: number[][];
}

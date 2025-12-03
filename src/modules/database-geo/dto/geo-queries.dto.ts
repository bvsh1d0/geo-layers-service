import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsNumber, IsOptional, IsString, IsUUID } from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class GetDetailsDto {
  @ApiProperty({ description: 'ID or external ID of the feature' })
  @IsString()
  id: string;

  @ApiPropertyOptional({ description: 'Include geometry in response' })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  includeGeometry?: boolean;
}

export class ForestHistoryQueryDto {
  @ApiProperty({ description: 'ID or external ID of the feature' })
  @IsString()
  id: string;

  @ApiPropertyOptional({ description: 'Start year filter' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  startYear?: number;

  @ApiPropertyOptional({ description: 'End year filter' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  endYear?: number;
}

export class PointQueryDto {
  @ApiProperty({ description: 'Longitude', example: -73.9857 })
  @Type(() => Number)
  @IsNumber()
  lng: number;

  @ApiProperty({ description: 'Latitude', example: 40.7484 })
  @Type(() => Number)
  @IsNumber()
  lat: number;
}

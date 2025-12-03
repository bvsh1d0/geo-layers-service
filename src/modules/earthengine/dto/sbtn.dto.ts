import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsArray, IsNumber } from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class SbtnQueryDto {
  @ApiPropertyOptional({
    description: 'Use binary version (natural vs non-natural)',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => value === 'true' || value === true)
  binary?: boolean;

  @ApiPropertyOptional({
    description: 'Polygon coordinates as JSON array [[lng, lat], ...]',
    example: '[[-73.9857, 40.7484], [-73.9857, 40.7584], [-73.9757, 40.7584], [-73.9757, 40.7484], [-73.9857, 40.7484]]',
  })
  @IsOptional()
  @IsArray()
  @Transform(({ value }) => (typeof value === 'string' ? JSON.parse(value) : value))
  geometry?: number[][];
}

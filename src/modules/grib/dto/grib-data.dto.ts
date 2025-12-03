import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class GribQueryDto {
  @ApiPropertyOptional({ description: 'Longitude', minimum: -180, maximum: 180 })
  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  @Type(() => Number)
  lon?: number;

  @ApiPropertyOptional({ description: 'Latitude', minimum: -90, maximum: 90 })
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  @Type(() => Number)
  lat?: number;
}

export class GribDataResponse {
  @ApiProperty({ description: 'Atmospheric level' })
  level: string;

  @ApiProperty({ description: 'Reference time of the forecast' })
  referenceTime: string;

  @ApiProperty({ description: 'Valid time of the forecast' })
  validTime: string;

  @ApiProperty({ description: 'Data bounds [minLon, minLat, maxLon, maxLat]' })
  bounds: [number, number, number, number];

  @ApiProperty({ description: 'Grid width' })
  width: number;

  @ApiProperty({ description: 'Grid height' })
  height: number;

  @ApiProperty({ description: 'Data URL or inline data' })
  data?: {
    u: number[][] | string;
    v: number[][] | string;
  };
}

export class GribPointResponse {
  @ApiProperty({ description: 'Longitude' })
  lon: number;

  @ApiProperty({ description: 'Latitude' })
  lat: number;

  @ApiProperty({ description: 'Wind speed in m/s' })
  speed: number;

  @ApiProperty({ description: 'Wind direction in degrees' })
  direction: number;

  @ApiProperty({ description: 'U component (east-west) in m/s' })
  u: number;

  @ApiProperty({ description: 'V component (north-south) in m/s' })
  v: number;

  @ApiProperty({ description: 'Atmospheric level' })
  level: string;

  @ApiProperty({ description: 'Valid time' })
  validTime: string;
}

export class GribStatusResponse {
  @ApiProperty({ description: 'Whether GRIB2 data is available' })
  available: boolean;

  @ApiProperty({ description: 'Last update time' })
  lastUpdate: string | null;

  @ApiProperty({ description: 'Available levels' })
  levels: string[];

  @ApiProperty({ description: 'Next scheduled update' })
  nextUpdate: string | null;
}

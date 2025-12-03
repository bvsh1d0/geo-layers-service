import { ApiProperty } from '@nestjs/swagger';
import { Type, Transform } from 'class-transformer';
import { IsNumber, IsString, Min, Max, IsOptional } from 'class-validator';

/**
 * Supported OSM layers (top-level tags)
 */
export const OSM_LAYERS = [
  'amenity',
  'building',
  'highway',
  'leisure',
  'natural',
  'waterway',
  'landuse',
  'shop',
  'tourism',
  'historic',
  'power',
  'railway',
  'boundary',
  'man_made',
  'public_transport',
  'place',
] as const;

export type OsmLayer = (typeof OSM_LAYERS)[number];

export class OsmQueryDto {
  @ApiProperty({
    description: 'Minimum latitude of bounding box',
    example: -22.89,
    minimum: -90,
    maximum: 90,
  })
  @IsNumber()
  @Min(-90)
  @Max(90)
  @Type(() => Number)
  minLat: number;

  @ApiProperty({
    description: 'Maximum latitude of bounding box',
    example: -22.88,
    minimum: -90,
    maximum: 90,
  })
  @IsNumber()
  @Min(-90)
  @Max(90)
  @Type(() => Number)
  maxLat: number;

  @ApiProperty({
    description: 'Minimum longitude of bounding box',
    example: -43.21,
    minimum: -180,
    maximum: 180,
  })
  @IsNumber()
  @Min(-180)
  @Max(180)
  @Type(() => Number)
  minLon: number;

  @ApiProperty({
    description: 'Maximum longitude of bounding box',
    example: -43.20,
    minimum: -180,
    maximum: 180,
  })
  @IsNumber()
  @Min(-180)
  @Max(180)
  @Type(() => Number)
  maxLon: number;

  @ApiProperty({
    description: 'Comma-separated list of OSM layers to retrieve',
    example: 'amenity,building,shop',
    enum: OSM_LAYERS,
  })
  @IsString()
  @Transform(({ value }) => value.trim())
  layers: string;

  @ApiProperty({
    description: 'Map zoom level (affects cache TTL)',
    example: 16,
    minimum: 10,
    maximum: 19,
    required: false,
  })
  @IsOptional()
  @IsNumber()
  @Min(10)
  @Max(19)
  @Type(() => Number)
  zoom?: number;

  @ApiProperty({
    description: 'Overpass API timeout in seconds',
    example: 25,
    minimum: 10,
    maximum: 60,
    required: false,
  })
  @IsOptional()
  @IsNumber()
  @Min(10)
  @Max(60)
  @Type(() => Number)
  timeout?: number;
}

export class OsmBbox {
  minLat: number;
  minLon: number;
  maxLat: number;
  maxLon: number;

  constructor(minLat: number, minLon: number, maxLat: number, maxLon: number) {
    this.minLat = minLat;
    this.minLon = minLon;
    this.maxLat = maxLat;
    this.maxLon = maxLon;
  }

  /**
   * Validate bounding box size (max 1 degree in each direction)
   */
  isValid(): boolean {
    const latDiff = Math.abs(this.maxLat - this.minLat);
    const lonDiff = Math.abs(this.maxLon - this.minLon);
    return latDiff <= 1 && lonDiff <= 1;
  }

  /**
   * Get as Overpass bbox string format: "minLat,minLon,maxLat,maxLon"
   */
  toOverpassString(): string {
    return `${this.minLat},${this.minLon},${this.maxLat},${this.maxLon}`;
  }
}

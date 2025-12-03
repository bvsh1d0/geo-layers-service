import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsNumber, IsOptional, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class GetWmsTileDto {
  @ApiProperty({ description: 'Bounding box (minx,miny,maxx,maxy)' })
  @IsString()
  bbox: string;

  @ApiProperty({ description: 'Tile width in pixels', default: 256 })
  @Type(() => Number)
  @IsNumber()
  @Min(64)
  @Max(1024)
  width: number = 256;

  @ApiProperty({ description: 'Tile height in pixels', default: 256 })
  @Type(() => Number)
  @IsNumber()
  @Min(64)
  @Max(1024)
  height: number = 256;

  @ApiPropertyOptional({ description: 'Coordinate reference system', default: 'EPSG:4326' })
  @IsOptional()
  @IsString()
  srs?: string = 'EPSG:4326';

  @ApiPropertyOptional({ description: 'Image format', default: 'image/png' })
  @IsOptional()
  @IsString()
  format?: string = 'image/png';
}

export class GetXyzTileDto {
  @ApiProperty({ description: 'Zoom level' })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(20)
  z: number;

  @ApiProperty({ description: 'Tile X coordinate' })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  x: number;

  @ApiProperty({ description: 'Tile Y coordinate' })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  y: number;
}

export class GetHistoricalTileDto {
  @ApiProperty({ description: 'Date for historical imagery (YYYY-MM-DD)' })
  @IsString()
  date: string;
}

export class BackfillHistoryDto {
  @ApiProperty({ description: 'Start date (YYYY-MM-DD)' })
  @IsString()
  startDate: string;

  @ApiProperty({ description: 'End date (YYYY-MM-DD)' })
  @IsString()
  endDate: string;
}

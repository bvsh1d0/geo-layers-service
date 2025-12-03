import { ApiProperty } from '@nestjs/swagger';
import { IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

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

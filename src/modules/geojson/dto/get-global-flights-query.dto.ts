import { ApiProperty } from '@nestjs/swagger';
import { IsNumber, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class GetGlobalFlightsQueryDto {
  @ApiProperty({
    description: 'Minimum latitude of the bounding box',
    example: -90,
    minimum: -90,
    maximum: 90,
  })
  @IsNumber()
  @Min(-90)
  @Max(90)
  @Type(() => Number)
  lamin: number;

  @ApiProperty({
    description: 'Minimum longitude of the bounding box',
    example: -180,
    minimum: -180,
    maximum: 180,
  })
  @IsNumber()
  @Min(-180)
  @Max(180)
  @Type(() => Number)
  lomin: number;

  @ApiProperty({
    description: 'Maximum latitude of the bounding box',
    example: 90,
    minimum: -90,
    maximum: 90,
  })
  @IsNumber()
  @Min(-90)
  @Max(90)
  @Type(() => Number)
  lamax: number;

  @ApiProperty({
    description: 'Maximum longitude of the bounding box',
    example: 180,
    minimum: -180,
    maximum: 180,
  })
  @IsNumber()
  @Min(-180)
  @Max(180)
  @Type(() => Number)
  lomax: number;
}

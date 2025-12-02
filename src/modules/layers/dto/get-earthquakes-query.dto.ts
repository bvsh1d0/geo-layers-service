import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsNumber, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class GetEarthquakesQueryDto {
  @ApiProperty({
    description: 'Start date/time for earthquake data query (ISO 8601 format)',
    example: '2024-01-01T00:00:00.000Z',
  })
  @IsDateString()
  startTime: string;

  @ApiProperty({
    description: 'End date/time for earthquake data query (ISO 8601 format)',
    example: '2024-01-07T23:59:59.999Z',
  })
  @IsDateString()
  endTime: string;

  @ApiPropertyOptional({
    description: 'Minimum magnitude filter (Richter scale)',
    example: 4.5,
    default: 4.5,
    minimum: 0,
    maximum: 10,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  @Type(() => Number)
  minMagnitude?: number = 4.5;
}

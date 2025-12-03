import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class GetWildfiresQueryDto {
  @ApiPropertyOptional({
    description: 'Number of days of wildfire data to retrieve (1-30)',
    example: 7,
    default: 7,
    minimum: 1,
    maximum: 30,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  @Type(() => Number)
  days?: number = 7;
}

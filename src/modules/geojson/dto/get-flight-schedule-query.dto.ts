import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class GetFlightScheduleQueryDto {
  @ApiProperty({
    description: 'Flight callsign (e.g., UAL1234, AA100)',
    example: 'UAL1234',
  })
  @IsString()
  @MinLength(3)
  callsign: string;
}

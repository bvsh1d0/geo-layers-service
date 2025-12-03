import { Module } from '@nestjs/common';
import { AisShipsGateway } from './gateways/ais-ships.gateway';

@Module({
  providers: [AisShipsGateway],
  exports: [AisShipsGateway],
})
export class StreamsModule {}

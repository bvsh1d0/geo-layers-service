import { Module } from '@nestjs/common';
import { EarthEngineService } from './earthengine.service';
import { EarthEngineController } from './earthengine.controller';
import {
  SbtnNaturalLandsProvider,
  RaddAlertsProvider,
  GladAlertsProvider,
  DistAlertsProvider,
  JaxaRainfallProvider,
} from './providers';
import { CacheModule } from '@/infra/cache/cache.module';

const providers = [
  EarthEngineService,
  SbtnNaturalLandsProvider,
  RaddAlertsProvider,
  GladAlertsProvider,
  DistAlertsProvider,
  JaxaRainfallProvider,
];

@Module({
  imports: [CacheModule],
  controllers: [EarthEngineController],
  providers,
  exports: providers,
})
export class EarthEngineModule {}

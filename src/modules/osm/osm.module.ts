import { Module } from '@nestjs/common';
import { HttpModule } from '@/infra/http/http.module';
import { CacheModule } from '@/infra/cache/cache.module';
import { OsmController } from './osm.controller';
import { OverpassProvider } from './providers';

@Module({
  imports: [HttpModule, CacheModule],
  controllers: [OsmController],
  providers: [OverpassProvider],
  exports: [OverpassProvider],
})
export class OsmModule {}

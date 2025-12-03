import { Module } from '@nestjs/common';
import { HttpModule } from '@/infra/http/http.module';
import { ImageryController } from './imagery.controller';
import { MapillaryProvider } from './providers/mapillary.provider';

@Module({
  imports: [HttpModule],
  controllers: [ImageryController],
  providers: [MapillaryProvider],
  exports: [MapillaryProvider],
})
export class ImageryModule {}

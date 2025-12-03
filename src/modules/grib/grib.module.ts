import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { GribController } from './grib.controller';
import { GfsFetcherProvider } from './providers/gfs-fetcher.provider';

@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [GribController],
  providers: [GfsFetcherProvider],
  exports: [GfsFetcherProvider],
})
export class GribModule {}

import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { GribController } from './grib.controller';
import { GfsFetcherService } from './services/gfs-fetcher.service';

@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [GribController],
  providers: [GfsFetcherService],
  exports: [GfsFetcherService],
})
export class GribModule {}

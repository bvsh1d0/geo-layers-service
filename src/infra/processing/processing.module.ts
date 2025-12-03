import { Module, Global } from '@nestjs/common';
import { ProcessingService } from './processing.service';

@Global()
@Module({
  providers: [ProcessingService],
  exports: [ProcessingService],
})
export class ProcessingModule {}

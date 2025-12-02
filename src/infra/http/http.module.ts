import { Module } from '@nestjs/common';
import { HttpModule as NestHttpModule } from '@nestjs/axios';

@Module({
  imports: [
    NestHttpModule.register({
      timeout: 30000,
      maxRedirects: 5,
    }),
  ],
  exports: [NestHttpModule],
})
export class HttpModule {}

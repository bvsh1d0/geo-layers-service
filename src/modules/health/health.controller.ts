import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { Public } from '@/common/decorators/public.decorator';
import { CacheService } from '@/infra/cache/cache.service';
import { DataSource } from 'typeorm';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly cacheService: CacheService,
    private readonly dataSource: DataSource,
  ) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'Basic health check' })
  async getHealth() {
    return {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      version: process.env.npm_package_version || '1.0.0',
    };
  }

  @Get('ready')
  @Public()
  @ApiOperation({ summary: 'Readiness probe for Kubernetes/Railway' })
  async getReadiness() {
    const checks = {
      cache: false,
      database: false,
    };

    try {
      checks.cache = await this.cacheService.ping();
    } catch {
      checks.cache = false;
    }

    try {
      await this.dataSource.query('SELECT 1');
      checks.database = true;
    } catch {
      checks.database = false;
    }

    const isReady = checks.cache && checks.database;

    return {
      ready: isReady,
      checks,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('live')
  @Public()
  @ApiOperation({ summary: 'Liveness probe for Kubernetes/Railway' })
  async getLiveness() {
    return { alive: true };
  }
}

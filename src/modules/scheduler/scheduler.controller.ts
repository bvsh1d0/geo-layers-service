import {
  Controller,
  Post,
  Get,
  Param,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import {
  DailySnapshotScheduler,
  TriggerResult,
  ProviderKey,
} from './schedulers/daily-snapshot.scheduler';

const VALID_PROVIDERS: ProviderKey[] = [
  'volcanoes',
  'active-volcanoes',
  'earthquakes',
  'wildfires',
  'active-storms',
  'recent-storms',
  'buoys-recent',
  'buoys-latest',
  'nws-weather-stations',
  'azos-weather-network',
  'wis2-stations',
];

@ApiTags('Admin')
@Controller('admin/snapshots')
export class SchedulerController {
  private readonly logger = new Logger(SchedulerController.name);

  constructor(private readonly snapshotScheduler: DailySnapshotScheduler) {}

  @Get('status')
  @ApiOperation({
    summary: 'Get scheduler status',
    description: 'Returns scheduler status and last run information',
  })
  @ApiResponse({ status: 200, description: 'Scheduler status' })
  getStatus() {
    const status = this.snapshotScheduler.getStatus();
    return {
      ...status,
      validProviders: VALID_PROVIDERS,
      endpoints: {
        triggerSingle: 'POST /admin/snapshots/trigger/:provider',
        triggerAll: 'POST /admin/snapshots/trigger-all',
      },
    };
  }

  @Post('trigger/:provider')
  @ApiOperation({
    summary: 'Trigger snapshot for a single provider',
    description: 'Manually trigger data collection for a specific provider',
  })
  @ApiParam({
    name: 'provider',
    enum: VALID_PROVIDERS,
    description: 'Provider name',
  })
  @ApiResponse({ status: 200, description: 'Snapshot triggered successfully' })
  @ApiResponse({ status: 400, description: 'Invalid provider' })
  async triggerProvider(@Param('provider') provider: string): Promise<TriggerResult> {
    if (!VALID_PROVIDERS.includes(provider as ProviderKey)) {
      throw new BadRequestException(
        `Invalid provider: ${provider}. Valid providers: ${VALID_PROVIDERS.join(', ')}`,
      );
    }

    this.logger.log(`Manual trigger requested for provider: ${provider}`);

    const result = await this.snapshotScheduler.triggerProvider(provider as ProviderKey);

    return result;
  }

  @Post('trigger-all')
  @ApiOperation({
    summary: 'Trigger snapshots for all providers',
    description: 'Manually trigger data collection for all 11 providers',
  })
  @ApiResponse({ status: 200, description: 'All snapshots triggered successfully' })
  async triggerAll(): Promise<{
    success: boolean;
    totalProviders: number;
    results: Array<{
      provider: string;
      success: boolean;
      featureCount?: number;
      snapshotId?: string;
      newFeatures?: number;
      updatedFeatures?: number;
      error?: string;
    }>;
  }> {
    this.logger.log('Manual trigger requested for all providers');

    const results = await this.snapshotScheduler.triggerAll();

    return {
      success: results.every(r => r.success),
      totalProviders: results.length,
      results,
    };
  }
}

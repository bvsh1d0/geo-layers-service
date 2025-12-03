import { Injectable, Logger } from '@nestjs/common';
import { EarthEngineService } from '../earthengine.service';
import { CacheService } from '@/infra/cache/cache.service';

export interface RaddAlertParams {
  geometry?: number[][]; // Polygon coordinates [[lng, lat], ...]
  confirmed?: boolean; // Only confirmed alerts (value 3)
}

export interface RaddAlertResponse {
  tileUrl: string;
  versionDate: string;
  legend: Record<number, string>;
  timestamp: Date;
}

const RADD_LEGEND: Record<number, string> = {
  2: 'Provisional alert',
  3: 'Confirmed alert',
};

@Injectable()
export class RaddAlertsProvider {
  private readonly logger = new Logger(RaddAlertsProvider.name);
  private readonly cacheTtl = 3600; // 1 hour

  private static readonly RADD_PATH = 'projects/radar-wur/raddalert/v1';

  constructor(
    private readonly eeService: EarthEngineService,
    private readonly cacheService: CacheService,
  ) {}

  async getMapUrl(params?: RaddAlertParams): Promise<RaddAlertResponse> {
    if (!this.eeService.isInitialized()) {
      throw new Error('Earth Engine not initialized');
    }

    const cacheKey = `ee:radd:${params?.confirmed ? 'confirmed' : 'all'}:${JSON.stringify(params?.geometry || 'global')}`;
    const cached = await this.cacheService.get<RaddAlertResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    const ee = this.eeService.getEE();
    const radd = ee.ImageCollection(RaddAlertsProvider.RADD_PATH);

    // Get the latest version date
    const versionDate = await this.getLatestVersionDate(radd);

    // Filter to latest version and get Alert band
    let alertImage = radd
      .filter(ee.Filter.eq('version_date', versionDate))
      .select(['Alert'])
      .mosaic();

    // Optionally filter to confirmed alerts only (value 3)
    if (params?.confirmed) {
      alertImage = alertImage.eq(3).selfMask();
    } else {
      alertImage = alertImage.gte(2).selfMask();
    }

    // Clip to geometry if provided
    if (params?.geometry) {
      const polygon = ee.Geometry.Polygon([params.geometry]);
      alertImage = alertImage.clip(polygon);
    }

    const visParams = {
      min: 0,
      max: 1,
      palette: ['#FF6600'], // Orange for alerts
    };

    const tileUrl = await this.eeService.getMapUrl(alertImage, visParams);

    const response: RaddAlertResponse = {
      tileUrl,
      versionDate: String(versionDate),
      legend: params?.confirmed ? { 3: 'Confirmed alert' } : RADD_LEGEND,
      timestamp: new Date(),
    };

    await this.cacheService.set(cacheKey, response, this.cacheTtl);
    return response;
  }

  private async getLatestVersionDate(radd: any): Promise<string> {
    const ee = this.eeService.getEE();
    return new Promise((resolve, reject) => {
      ee.List(
        radd.reduceColumns(ee.Reducer.toList(), ['version_date']).get('list'),
      )
        .distinct()
        .sort()
        .reverse()
        .get(0)
        .evaluate((result: string, error: any) => {
          if (error) reject(error);
          else resolve(result);
        });
    });
  }
}

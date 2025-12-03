import { Injectable, Logger } from '@nestjs/common';
import { EarthEngineService } from '../earthengine.service';
import { CacheService } from '@/infra/cache/cache.service';

export interface GladAlertParams {
  geometry?: number[][]; // Polygon coordinates [[lng, lat], ...]
  confirmed?: boolean; // Only high confidence alerts (value 3)
}

export interface GladAlertResponse {
  tileUrl: string;
  legend: Record<number, string>;
  timestamp: Date;
}

const GLAD_LEGEND: Record<number, string> = {
  2: 'Low confidence alert',
  3: 'High confidence alert',
};

@Injectable()
export class GladAlertsProvider {
  private readonly logger = new Logger(GladAlertsProvider.name);
  private readonly cacheTtl = 3600; // 1 hour

  private static readonly GLAD_PATH = 'projects/glad/alert/UpdResult';

  constructor(
    private readonly eeService: EarthEngineService,
    private readonly cacheService: CacheService,
  ) {}

  async getMapUrl(params?: GladAlertParams): Promise<GladAlertResponse> {
    if (!this.eeService.isInitialized()) {
      throw new Error('Earth Engine not initialized');
    }

    const cacheKey = `ee:glad:${params?.confirmed ? 'confirmed' : 'all'}:${JSON.stringify(params?.geometry || 'global')}`;
    const cached = await this.cacheService.get<GladAlertResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    const ee = this.eeService.getEE();

    // Load GLAD alerts and select the 24-day confidence band
    let alertImage = ee
      .ImageCollection(GladAlertsProvider.GLAD_PATH)
      .select(['conf24'], ['Alert'])
      .mosaic();

    // Optionally filter to high confidence alerts only (value 3)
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
      palette: ['#FF0000'], // Red for alerts
    };

    const tileUrl = await this.eeService.getMapUrl(alertImage, visParams);

    const response: GladAlertResponse = {
      tileUrl,
      legend: params?.confirmed ? { 3: 'High confidence alert' } : GLAD_LEGEND,
      timestamp: new Date(),
    };

    await this.cacheService.set(cacheKey, response, this.cacheTtl);
    return response;
  }
}

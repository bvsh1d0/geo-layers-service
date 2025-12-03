import { Injectable, Logger } from '@nestjs/common';
import { EarthEngineService } from '../earthengine.service';
import { CacheService } from '@/infra/cache/cache.service';

export interface DistAlertParams {
  geometry?: number[][]; // Polygon coordinates [[lng, lat], ...]
  startDate: string; // YYYY-MM-DD format
  endDate: string; // YYYY-MM-DD format
}

export interface DistAlertResponse {
  tileUrl: string;
  startDate: string;
  endDate: string;
  legend: Record<string, string>;
  timestamp: Date;
}

@Injectable()
export class DistAlertsProvider {
  private readonly logger = new Logger(DistAlertsProvider.name);
  private readonly cacheTtl = 3600; // 1 hour

  private static readonly DIST_PATH = 'projects/glad/HLSDIST/current';
  private static readonly REF_DATE = '2020-12-31';

  constructor(
    private readonly eeService: EarthEngineService,
    private readonly cacheService: CacheService,
  ) {}

  async getMapUrl(params: DistAlertParams): Promise<DistAlertResponse> {
    if (!this.eeService.isInitialized()) {
      throw new Error('Earth Engine not initialized');
    }

    const cacheKey = `ee:dist:${params.startDate}:${params.endDate}:${JSON.stringify(params.geometry || 'global')}`;
    const cached = await this.cacheService.get<DistAlertResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    const ee = this.eeService.getEE();

    // Load DIST-ALERT global mosaics
    const globalDistStatus = ee
      .ImageCollection(DistAlertsProvider.DIST_PATH + '/VEG-DIST-STATUS')
      .mosaic()
      .unmask(0);

    const globalDistDate = ee
      .ImageCollection(DistAlertsProvider.DIST_PATH + '/VEG-DIST-DATE')
      .mosaic()
      .unmask(0);

    // Convert dates to days since reference date (2020-12-31)
    const refDate = ee.Date(DistAlertsProvider.REF_DATE);
    const alertStartDay = ee.Date(params.startDate).difference(refDate, 'day');

    // Make end date inclusive by adding 1 day
    const inclusiveEndDate = ee.Date(params.endDate).advance(1, 'day');
    const alertEndDay = inclusiveEndDate.difference(refDate, 'day');

    // Filter alerts: status >= 6 AND date within range
    let alertsLayer = globalDistStatus
      .gte(6)
      .and(globalDistDate.gte(alertStartDay))
      .and(globalDistDate.lt(alertEndDay))
      .selfMask();

    // Clip to geometry if provided
    if (params.geometry) {
      const polygon = ee.Geometry.Polygon([params.geometry]);
      alertsLayer = alertsLayer.clip(polygon);
    }

    const visParams = {
      min: 0,
      max: 1,
      palette: ['#FF00FF'], // Magenta for disturbance alerts
    };

    const tileUrl = await this.eeService.getMapUrl(alertsLayer, visParams);

    const response: DistAlertResponse = {
      tileUrl,
      startDate: params.startDate,
      endDate: params.endDate,
      legend: {
        disturbance: 'Vegetation disturbance detected',
      },
      timestamp: new Date(),
    };

    await this.cacheService.set(cacheKey, response, this.cacheTtl);
    return response;
  }
}

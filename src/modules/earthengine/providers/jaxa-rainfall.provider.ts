import { Injectable, Logger } from '@nestjs/common';
import { EarthEngineService } from '../earthengine.service';
import { CacheService } from '@/infra/cache/cache.service';

export interface JaxaRainfallParams {
  geometry: number[][]; // Polygon coordinates [[lng, lat], ...]
  startDate: string; // YYYY-MM-DD format
  endDate: string; // YYYY-MM-DD format
}

export interface JaxaRainfallResponse {
  totalPrecipMM: number;
  dailyData: { date: string; precipMM: number }[];
  geometry: number[][];
  startDate: string;
  endDate: string;
  timestamp: Date;
}

export interface JaxaRainfallMapParams {
  startDate: string;
  endDate: string;
  geometry?: number[][];
}

export interface JaxaRainfallMapResponse {
  tileUrl: string;
  startDate: string;
  endDate: string;
  legend: Record<string, string>;
  timestamp: Date;
}

@Injectable()
export class JaxaRainfallProvider {
  private readonly logger = new Logger(JaxaRainfallProvider.name);
  private readonly cacheTtl = 3600; // 1 hour

  private static readonly JAXA_PATH = 'JAXA/GPM_L3/GSMaP/v8/operational';

  constructor(
    private readonly eeService: EarthEngineService,
    private readonly cacheService: CacheService,
  ) {}

  /**
   * Get rainfall statistics for a polygon
   */
  async getRainfallData(params: JaxaRainfallParams): Promise<JaxaRainfallResponse> {
    if (!this.eeService.isInitialized()) {
      throw new Error('Earth Engine not initialized');
    }

    const cacheKey = `ee:jaxa:data:${params.startDate}:${params.endDate}:${JSON.stringify(params.geometry)}`;
    const cached = await this.cacheService.get<JaxaRainfallResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    const ee = this.eeService.getEE();

    const polygon = ee.Geometry.Polygon([params.geometry]);
    const start = ee.Date(params.startDate);
    const end = ee.Date(params.endDate);

    const dataset = ee
      .ImageCollection(JaxaRainfallProvider.JAXA_PATH)
      .filterDate(start, end)
      .select('hourlyPrecipRate');

    const totalPrecipitation = dataset.sum();

    const [totalPrecip, dailyData] = await Promise.all([
      this.calculateTotalPrecipitation(totalPrecipitation, polygon),
      this.getDailyPrecipitation(start, end, polygon),
    ]);

    const response: JaxaRainfallResponse = {
      totalPrecipMM: totalPrecip,
      dailyData,
      geometry: params.geometry,
      startDate: params.startDate,
      endDate: params.endDate,
      timestamp: new Date(),
    };

    await this.cacheService.set(cacheKey, response, this.cacheTtl);
    return response;
  }

  /**
   * Get rainfall map tiles for visualization
   */
  async getMapUrl(params: JaxaRainfallMapParams): Promise<JaxaRainfallMapResponse> {
    if (!this.eeService.isInitialized()) {
      throw new Error('Earth Engine not initialized');
    }

    const cacheKey = `ee:jaxa:map:${params.startDate}:${params.endDate}:${JSON.stringify(params.geometry || 'global')}`;
    const cached = await this.cacheService.get<JaxaRainfallMapResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    const ee = this.eeService.getEE();

    const start = ee.Date(params.startDate);
    const end = ee.Date(params.endDate);

    let rainfall = ee
      .ImageCollection(JaxaRainfallProvider.JAXA_PATH)
      .filterDate(start, end)
      .select('hourlyPrecipRate')
      .sum();

    if (params.geometry) {
      const polygon = ee.Geometry.Polygon([params.geometry]);
      rainfall = rainfall.clip(polygon);
    }

    const visParams = {
      min: 0,
      max: 100,
      palette: [
        '#FFFFFF', // 0mm - white
        '#C6DBEF', // light blue
        '#6BAED6', // medium blue
        '#2171B5', // dark blue
        '#08306B', // very dark blue
      ],
    };

    const tileUrl = await this.eeService.getMapUrl(rainfall, visParams);

    const response: JaxaRainfallMapResponse = {
      tileUrl,
      startDate: params.startDate,
      endDate: params.endDate,
      legend: {
        '0': '0 mm',
        '25': '25 mm',
        '50': '50 mm',
        '75': '75 mm',
        '100+': '100+ mm',
      },
      timestamp: new Date(),
    };

    await this.cacheService.set(cacheKey, response, this.cacheTtl);
    return response;
  }

  private async calculateTotalPrecipitation(
    totalPrecip: any,
    geometry: any,
  ): Promise<number> {
    const ee = this.eeService.getEE();
    return new Promise((resolve, reject) => {
      totalPrecip
        .reduceRegion({
          reducer: ee.Reducer.sum(),
          geometry: geometry,
          scale: 10000,
          tileScale: 4,
          bestEffort: true,
          maxPixels: 1e13,
        })
        .evaluate((result: any, error: any) => {
          if (error) {
            reject(new Error(`Earth Engine calculation failed: ${error.message || error}`));
            return;
          }
          resolve(result?.hourlyPrecipRate || 0);
        });
    });
  }

  private async getDailyPrecipitation(
    start: any,
    end: any,
    geometry: any,
  ): Promise<{ date: string; precipMM: number }[]> {
    const ee = this.eeService.getEE();

    try {
      const days = ee.List.sequence(0, end.difference(start, 'day').subtract(1));

      const dailyImages = ee.ImageCollection(
        days.map((d: any) => {
          const date = start.advance(d, 'day');
          const nextDate = date.advance(1, 'day');

          return ee
            .ImageCollection(JaxaRainfallProvider.JAXA_PATH)
            .filterDate(date, nextDate)
            .select('hourlyPrecipRate')
            .sum()
            .set('date', date.format('YYYY-MM-dd'))
            .set('system:time_start', date.millis());
        }),
      );

      const timeSeries = dailyImages.map((img: any) => {
        const date = img.get('date');
        const sum = img
          .reduceRegion({
            reducer: ee.Reducer.sum(),
            geometry: geometry,
            scale: 10000,
            maxPixels: 1e13,
          })
          .get('hourlyPrecipRate');

        return ee.Feature(null, { date, precipMM: sum });
      });

      const [dates, values] = await Promise.all([
        new Promise<string[]>((resolve, reject) => {
          timeSeries
            .aggregate_array('date')
            .evaluate((result: string[], error: any) => {
              if (error) reject(error);
              else resolve(result);
            });
        }),
        new Promise<number[]>((resolve, reject) => {
          timeSeries
            .aggregate_array('precipMM')
            .evaluate((result: number[], error: any) => {
              if (error) reject(error);
              else resolve(result);
            });
        }),
      ]);

      return dates.map((date, i) => ({
        date,
        precipMM: values[i] || 0,
      }));
    } catch (error) {
      this.logger.error('Error getting daily precipitation data', error);
      return [];
    }
  }
}

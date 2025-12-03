import { Injectable, Logger } from '@nestjs/common';
import { EarthEngineService } from '../earthengine.service';
import { CacheService } from '@/infra/cache/cache.service';

export interface SbtnMapParams {
  geometry?: number[][]; // Polygon coordinates [[lng, lat], ...]
  binary?: boolean; // Use binary version
}

export interface SbtnMapResponse {
  tileUrl: string;
  legend: Record<number, string>;
  timestamp: Date;
}

const SBTN_CLASSES: Record<number, string> = {
  1: 'Tree cover',
  2: 'Crop',
  3: 'Vegetation',
  4: 'Water',
  5: 'Bare land',
  6: 'Snow',
  7: 'Peat',
  8: 'Built-up',
  9: 'Mangrove',
  10: 'Tidal flat',
  11: 'Seagrass',
  12: 'Coral reef',
  13: 'Salt marsh',
  14: 'Kelp forest',
  15: 'Oyster reef',
  16: 'Shrubland',
  17: 'Grassland',
  18: 'Wetland',
  19: 'Moss/lichen',
  20: 'Sparse vegetation',
};

const SBTN_PALETTE = [
  '#006400', // Tree cover (dark green)
  '#FFD700', // Crop (gold)
  '#90EE90', // Vegetation (light green)
  '#0000FF', // Water (blue)
  '#DEB887', // Bare land (tan)
  '#FFFFFF', // Snow (white)
  '#8B4513', // Peat (brown)
  '#808080', // Built-up (gray)
  '#228B22', // Mangrove (forest green)
  '#87CEEB', // Tidal flat (sky blue)
  '#20B2AA', // Seagrass (light sea green)
  '#FF7F50', // Coral reef (coral)
  '#9370DB', // Salt marsh (medium purple)
  '#2E8B57', // Kelp forest (sea green)
  '#708090', // Oyster reef (slate gray)
  '#BDB76B', // Shrubland (dark khaki)
  '#ADFF2F', // Grassland (green yellow)
  '#4682B4', // Wetland (steel blue)
  '#556B2F', // Moss/lichen (dark olive)
  '#F0E68C', // Sparse vegetation (khaki)
];

@Injectable()
export class SbtnNaturalLandsProvider {
  private readonly logger = new Logger(SbtnNaturalLandsProvider.name);
  private readonly cacheTtl = 3600; // 1 hour

  private static readonly ALL_CLASSES_PATH =
    'projects/wri-datalab/SBTN/natLands_beta/naturalLands_allClasses_20230516';
  private static readonly BINARY_PATH =
    'projects/wri-datalab/SBTN/natLands_beta/naturalLands_binary_20230516';

  constructor(
    private readonly eeService: EarthEngineService,
    private readonly cacheService: CacheService,
  ) {}

  async getMapUrl(params?: SbtnMapParams): Promise<SbtnMapResponse> {
    if (!this.eeService.isInitialized()) {
      throw new Error('Earth Engine not initialized');
    }

    const cacheKey = `ee:sbtn:${params?.binary ? 'binary' : 'all'}:${JSON.stringify(params?.geometry || 'global')}`;
    const cached = await this.cacheService.get<SbtnMapResponse>(cacheKey);
    if (cached) {
      return cached;
    }

    const ee = this.eeService.getEE();
    const imagePath = params?.binary
      ? SbtnNaturalLandsProvider.BINARY_PATH
      : SbtnNaturalLandsProvider.ALL_CLASSES_PATH;

    let image = ee.Image(imagePath);

    if (params?.geometry) {
      const polygon = ee.Geometry.Polygon([params.geometry]);
      image = image.clip(polygon);
    }

    const visParams = params?.binary
      ? { min: 0, max: 1, palette: ['#FF0000', '#00FF00'] }
      : { min: 1, max: 20, palette: SBTN_PALETTE };

    const tileUrl = await this.eeService.getMapUrl(image, visParams);

    const response: SbtnMapResponse = {
      tileUrl,
      legend: params?.binary ? { 0: 'Not Natural', 1: 'Natural' } : SBTN_CLASSES,
      timestamp: new Date(),
    };

    await this.cacheService.set(cacheKey, response, this.cacheTtl);
    return response;
  }
}

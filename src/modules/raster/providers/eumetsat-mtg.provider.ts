import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { BaseRasterProvider, WmsLayerInfo } from './base-raster.provider';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';

@Injectable()
export class EumetsatMtgProvider extends BaseRasterProvider {
  private static readonly BASE_URL = 'https://view.eumetsat.int/geoserver/ows';

  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, 'EUMETSAT MTG', 300);
  }

  getLayerInfo(): WmsLayerInfo[] {
    return [
      {
        name: 'geocolor',
        title: 'MTG Full Disk - GeoColor',
        baseUrl: EumetsatMtgProvider.BASE_URL,
        layer: 'mtg_fd:rgb_geocolour',
        format: 'image/png',
        transparent: true,
        cacheTtl: 300,
      },
    ];
  }
}

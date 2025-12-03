import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { BaseRasterProvider, WmsLayerInfo } from './base-raster.provider';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';

@Injectable()
export class EumetsatMumiProvider extends BaseRasterProvider {
  private static readonly BASE_URL = 'https://view.eumetsat.int/geoserver/mumi/wms';

  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, 'EUMETSAT MUMI', 300);
  }

  getLayerInfo(): WmsLayerInfo[] {
    return [
      {
        name: 'natural_color',
        title: 'Wide Area Coverage - Natural Color',
        baseUrl: EumetsatMumiProvider.BASE_URL,
        layer: 'wideareacoverage_rgb_natural',
        format: 'image/png',
        transparent: true,
        cacheTtl: 300,
      },
      {
        name: 'ir_cloud',
        title: 'World Cloud Map - IR108',
        baseUrl: EumetsatMumiProvider.BASE_URL,
        layer: 'worldcloudmap_ir108',
        format: 'image/png',
        transparent: true,
        cacheTtl: 300,
      },
    ];
  }
}

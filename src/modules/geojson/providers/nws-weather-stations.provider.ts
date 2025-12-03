import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { LayerProvider, GeoJSONFeatureCollection } from '@/common/types/layer-types';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';
import { BaseLayerProvider } from './base-layer.provider';

@Injectable()
export class NWSWeatherStationsProvider extends BaseLayerProvider {
  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, LayerProvider.NWS_WEATHER_STATIONS);
  }

  protected async fetchData(): Promise<GeoJSONFeatureCollection> {
    const url = this.configService.get('NWS_STATIONS_URL', { infer: true });
    return this.httpGet<GeoJSONFeatureCollection>(url, {
      headers: {
        Accept: 'application/geo+json',
        'User-Agent': 'GeoLayersService/1.0',
      },
    });
  }
}

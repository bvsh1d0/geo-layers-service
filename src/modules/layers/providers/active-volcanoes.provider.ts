import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { LayerProvider, GeoJSONFeatureCollection } from '@/common/types/layer-types';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';
import { BaseLayerProvider } from './base-layer.provider';

@Injectable()
export class ActiveVolcanoesProvider extends BaseLayerProvider {
  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, LayerProvider.ACTIVE_VOLCANOES);
  }

  protected async fetchData(): Promise<GeoJSONFeatureCollection> {
    const baseUrl = this.configService.get('ACTIVE_VOLCANOES_URL', { infer: true });

    // Build GDACS URL with date range
    const today = new Date();
    const pastYear = new Date(today);
    pastYear.setFullYear(today.getFullYear() - 1);

    const fromDate = pastYear.toISOString().split('T')[0];
    const toDate = today.toISOString().split('T')[0];

    const url = `${baseUrl}?fromDate=${fromDate}&toDate=${toDate}&alertlevel=Green;Orange;Red&eventlist=VO`;

    return this.httpGet<GeoJSONFeatureCollection>(url);
  }
}

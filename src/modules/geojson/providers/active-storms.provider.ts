import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { LayerProvider, GeoJSONFeatureCollection, GeoJSONFeature } from '@/common/types/layer-types';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';
import { BaseLayerProvider } from './base-layer.provider';

@Injectable()
export class ActiveStormsProvider extends BaseLayerProvider {
  private readonly layerIds = [1, 2, 3, 4];

  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, LayerProvider.ACTIVE_STORMS);
  }

  protected async fetchData(): Promise<GeoJSONFeatureCollection> {
    const baseUrl = this.configService.get('ACTIVE_STORMS_URL', { infer: true });

    // Fetch all layers in parallel
    const layerPromises = this.layerIds.map(async (layerId) => {
      const url = `${baseUrl}/${layerId}/query?where=1%3D1&outFields=*&f=geojson`;
      try {
        const data = await this.httpGet<GeoJSONFeatureCollection>(url);
        return data.features || [];
      } catch (error) {
        this.logger.warn(`Failed to fetch layer ${layerId}: ${error}`);
        return [];
      }
    });

    const layerResults = await Promise.all(layerPromises);
    const allFeatures: GeoJSONFeature[] = layerResults.flat();

    return {
      type: 'FeatureCollection',
      features: allFeatures,
    };
  }
}

import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { LayerProvider, GeoJSONFeatureCollection, GeoJSONFeature } from '@/common/types/layer-types';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';
import { BaseLayerProvider } from './base-layer.provider';

@Injectable()
export class BuoysRecentProvider extends BaseLayerProvider {
  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, LayerProvider.BUOYS_RECENT);
  }

  protected async fetchData(): Promise<GeoJSONFeatureCollection> {
    const url = this.configService.get('BUOYS_RECENT_URL', { infer: true });
    const xmlData = await this.httpGet<string>(url, {
      headers: { Accept: 'application/xml' },
      responseType: 'text',
    });

    // Parse XML using regex (same pattern as ibicash-back)
    const stationRegex = /<station[^>]*id="([^"]*)"[^>]*lat="([^"]*)"[^>]*lon="([^"]*)"[^>]*name="([^"]*)"[^>]*>/g;
    const features: GeoJSONFeature[] = [];
    let match;

    while ((match = stationRegex.exec(xmlData)) !== null) {
      const [, id, lat, lon, name] = match;
      features.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [parseFloat(lon), parseFloat(lat)],
        },
        properties: {
          id,
          name,
          latitude: parseFloat(lat),
          longitude: parseFloat(lon),
        },
      });
    }

    return {
      type: 'FeatureCollection',
      features,
    };
  }
}

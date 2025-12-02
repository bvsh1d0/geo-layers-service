import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { LayerProvider, GeoJSONFeatureCollection, GeoJSONFeature } from '@/common/types/layer-types';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';
import { BaseLayerProvider } from './base-layer.provider';

@Injectable()
export class BuoysLatestProvider extends BaseLayerProvider {
  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, LayerProvider.BUOYS_LATEST);
  }

  protected async fetchData(): Promise<GeoJSONFeatureCollection> {
    const url = this.configService.get('BUOYS_LATEST_URL', { infer: true });
    const textData = await this.httpGet<string>(url, {
      headers: { Accept: 'text/plain' },
      responseType: 'text',
    });

    // Parse text format (whitespace-separated values)
    const lines = textData.split('\n').filter((line) => line.trim());
    const features: GeoJSONFeature[] = [];

    // Skip header lines (usually start with #)
    for (const line of lines) {
      if (line.startsWith('#')) continue;

      const parts = line.trim().split(/\s+/);
      if (parts.length < 5) continue;

      const [stationId, lat, lon, year, month, day, hour, minute, ...additionalData] = parts;

      const latitude = parseFloat(lat);
      const longitude = parseFloat(lon);

      if (isNaN(latitude) || isNaN(longitude)) continue;

      features.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [longitude, latitude],
        },
        properties: {
          stationId,
          latitude,
          longitude,
          year: parseInt(year, 10),
          month: parseInt(month, 10),
          day: parseInt(day, 10),
          hour: parseInt(hour, 10),
          minute: parseInt(minute, 10),
          additionalData: additionalData.join(' '),
        },
      });
    }

    return {
      type: 'FeatureCollection',
      features,
    };
  }
}

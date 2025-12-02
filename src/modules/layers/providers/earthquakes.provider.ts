import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { LayerProvider, GeoJSONFeatureCollection } from '@/common/types/layer-types';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';
import { BaseLayerProvider } from './base-layer.provider';
import { GetEarthquakesQueryDto } from '../dto';

@Injectable()
export class EarthquakesProvider extends BaseLayerProvider {
  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, LayerProvider.EARTHQUAKES);
  }

  protected async fetchData(dto: GetEarthquakesQueryDto): Promise<GeoJSONFeatureCollection> {
    const baseUrl = this.configService.get('EARTHQUAKES_URL', { infer: true });

    const params = new URLSearchParams({
      starttime: dto.startTime,
      endtime: dto.endTime,
      minmagnitude: String(dto.minMagnitude ?? 4.5),
    });

    const url = `${baseUrl}&${params.toString()}`;
    return this.httpGet<GeoJSONFeatureCollection>(url);
  }
}

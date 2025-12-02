import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { LayerProvider } from '@/common/types/layer-types';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';
import { BaseLayerProvider } from './base-layer.provider';
import { GetFlightScheduleQueryDto } from '../dto';

@Injectable()
export class FlightScheduleProvider extends BaseLayerProvider {
  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, LayerProvider.FLIGHT_SCHEDULE);
  }

  protected async fetchData(dto: GetFlightScheduleQueryDto): Promise<object> {
    const baseUrl = this.configService.get('AERODATABOX_API_URL', { infer: true });
    const apiKey = this.configService.get('AERODATABOX_API_KEY', { infer: true });

    if (!apiKey) {
      throw new Error('AERODATABOX_API_KEY is not configured');
    }

    const url = `${baseUrl}/flights/callsign/${dto.callsign}`;
    const response = await this.httpGet<object | object[]>(url, {
      headers: {
        'X-RapidAPI-Key': apiKey,
        'X-RapidAPI-Host': 'aerodatabox.p.rapidapi.com',
      },
    });

    // Return first item if array, otherwise return as-is
    if (Array.isArray(response)) {
      return response[0] || null;
    }
    return response;
  }
}

import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';

export interface MapillarySearchParams {
  bbox?: string; // west,south,east,north
  closeTo?: { lat: number; lng: number };
  radius?: number; // meters
  limit?: number;
  startDate?: string;
  endDate?: string;
}

export interface MapillaryImage {
  id: string;
  captured_at: number;
  compass_angle: number;
  geometry: {
    type: 'Point';
    coordinates: [number, number];
  };
  sequence_id: string;
  is_pano: boolean;
}

export interface MapillarySearchResponse {
  data: MapillaryImage[];
}

@Injectable()
export class MapillaryProvider {
  private readonly logger = new Logger(MapillaryProvider.name);
  private static readonly BASE_URL = 'https://graph.mapillary.com';
  private readonly cacheTtl = 3600; // 1 hour

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService<Env, true>,
    private readonly cacheService: CacheService,
  ) {}

  async searchImages(params: MapillarySearchParams): Promise<MapillarySearchResponse> {
    const accessToken = this.configService.get('MAPILLARY_ACCESS_TOKEN', { infer: true });
    if (!accessToken) {
      throw new Error('MAPILLARY_ACCESS_TOKEN not configured');
    }

    const cacheKey = this.buildCacheKey(params);
    const cached = await this.cacheService.get<MapillarySearchResponse>(cacheKey);
    if (cached) {
      this.logger.debug('Cache hit for Mapillary search');
      return cached;
    }

    const url = this.buildSearchUrl(params, accessToken);
    this.logger.debug(`Searching Mapillary images: ${url}`);

    const response = await firstValueFrom(
      this.httpService.get<MapillarySearchResponse>(url, { timeout: 30000 }),
    );

    await this.cacheService.set(cacheKey, response.data, this.cacheTtl);
    return response.data;
  }

  async getImageDetails(imageId: string): Promise<MapillaryImage> {
    const accessToken = this.configService.get('MAPILLARY_ACCESS_TOKEN', { infer: true });
    if (!accessToken) {
      throw new Error('MAPILLARY_ACCESS_TOKEN not configured');
    }

    const cacheKey = `imagery:mapillary:image:${imageId}`;
    const cached = await this.cacheService.get<MapillaryImage>(cacheKey);
    if (cached) {
      return cached;
    }

    const fields = 'id,captured_at,compass_angle,geometry,sequence_id,is_pano,thumb_1024_url,thumb_2048_url';
    const url = `${MapillaryProvider.BASE_URL}/${imageId}?fields=${fields}&access_token=${accessToken}`;

    const response = await firstValueFrom(
      this.httpService.get<MapillaryImage>(url, { timeout: 15000 }),
    );

    await this.cacheService.set(cacheKey, response.data, this.cacheTtl);
    return response.data;
  }

  async getNearbyImages(lat: number, lng: number, radius: number = 100): Promise<MapillarySearchResponse> {
    return this.searchImages({
      closeTo: { lat, lng },
      radius,
      limit: 50,
    });
  }

  private buildSearchUrl(params: MapillarySearchParams, accessToken: string): string {
    const queryParams = new URLSearchParams({
      access_token: accessToken,
      fields: 'id,captured_at,compass_angle,geometry,sequence_id,is_pano',
    });

    if (params.bbox) {
      queryParams.set('bbox', params.bbox);
    }

    if (params.closeTo) {
      queryParams.set('closeto', `${params.closeTo.lng},${params.closeTo.lat}`);
    }

    if (params.radius) {
      queryParams.set('radius', params.radius.toString());
    }

    if (params.limit) {
      queryParams.set('limit', Math.min(params.limit, 2000).toString());
    }

    if (params.startDate) {
      queryParams.set('start_captured_at', params.startDate);
    }

    if (params.endDate) {
      queryParams.set('end_captured_at', params.endDate);
    }

    return `${MapillaryProvider.BASE_URL}/images?${queryParams.toString()}`;
  }

  private buildCacheKey(params: MapillarySearchParams): string {
    const parts = ['imagery:mapillary:search'];

    if (params.bbox) {
      parts.push(`bbox:${params.bbox}`);
    }
    if (params.closeTo) {
      parts.push(`near:${params.closeTo.lat},${params.closeTo.lng}`);
    }
    if (params.radius) {
      parts.push(`r:${params.radius}`);
    }

    return parts.join(':');
  }
}

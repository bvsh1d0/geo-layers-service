import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';

export interface TileRequest {
  z: number;
  x: number;
  y: number;
}

@Injectable()
export class NoaaNesdisProvider {
  private readonly logger = new Logger(NoaaNesdisProvider.name);
  private static readonly BASE_URL =
    'https://satellitemaps.nesdis.noaa.gov/arcgis/rest/services/MERGEDGC_current/ImageServer/tile';
  private readonly cacheTtl = 300; // 5 min

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService<Env, true>,
    private readonly cacheService: CacheService,
  ) {}

  getLayerInfo() {
    return {
      name: 'merged_geocolor',
      title: 'NOAA NESDIS Merged GeoColor (Americas)',
      type: 'xyz',
      urlTemplate: `${NoaaNesdisProvider.BASE_URL}/{z}/{y}/{x}`,
      format: 'image/png',
      cacheTtl: this.cacheTtl,
    };
  }

  async getTile(request: TileRequest): Promise<{ data: Buffer; contentType: string }> {
    const cacheKey = `tiles:noaa-nesdis:${request.z}:${request.x}:${request.y}`;

    const cached = await this.cacheService.get<string>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for tile ${request.z}/${request.x}/${request.y}`);
      return {
        data: Buffer.from(cached, 'base64'),
        contentType: 'image/png',
      };
    }

    const url = `${NoaaNesdisProvider.BASE_URL}/${request.z}/${request.y}/${request.x}`;
    this.logger.debug(`Fetching NESDIS tile: ${url}`);

    const response = await firstValueFrom(
      this.httpService.get(url, {
        responseType: 'arraybuffer',
        timeout: 15000,
      }),
    );

    const data = Buffer.from(response.data);
    await this.cacheService.set(cacheKey, data.toString('base64'), this.cacheTtl);

    return {
      data,
      contentType: 'image/png',
    };
  }
}

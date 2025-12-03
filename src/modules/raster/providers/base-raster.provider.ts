import { Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';

export interface WmsLayerInfo {
  name: string;
  title: string;
  baseUrl: string;
  layer: string;
  format: string;
  transparent: boolean;
  cacheTtl: number;
}

export interface WmsCapabilities {
  layers: WmsLayerInfo[];
  version: string;
  title: string;
}

export interface RasterTileRequest {
  bbox: string; // minx,miny,maxx,maxy
  width: number;
  height: number;
  srs?: string;
  format?: string;
  time?: string; // ISO 8601 format for historical imagery
}

export abstract class BaseRasterProvider {
  protected readonly logger: Logger;
  protected readonly cacheTtl: number;

  constructor(
    protected readonly httpService: HttpService,
    protected readonly configService: ConfigService<Env, true>,
    protected readonly cacheService: CacheService,
    protected readonly providerName: string,
    cacheTtl: number = 300, // 5 min default
  ) {
    this.logger = new Logger(this.constructor.name);
    this.cacheTtl = cacheTtl;
  }

  abstract getLayerInfo(): WmsLayerInfo[];

  async getCapabilities(): Promise<WmsCapabilities> {
    const layers = this.getLayerInfo();
    return {
      layers,
      version: '1.3.0',
      title: this.providerName,
    };
  }

  async getTile(
    layer: string,
    request: RasterTileRequest,
  ): Promise<{ data: Buffer; contentType: string }> {
    const layerInfo = this.getLayerInfo().find((l) => l.name === layer);
    if (!layerInfo) {
      throw new Error(`Layer ${layer} not found`);
    }

    // Include time in cache key if provided
    const timeKey = request.time ? `:${request.time}` : '';
    const cacheKey = `raster:${this.providerName}:${layer}:${request.bbox}:${request.width}x${request.height}${timeKey}`;
    const cached = await this.cacheService.get<string>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for ${layer}`);
      return {
        data: Buffer.from(cached, 'base64'),
        contentType: layerInfo.format,
      };
    }

    const url = this.buildWmsUrl(layerInfo, request);
    this.logger.debug(`Fetching tile: ${url}`);

    const response = await firstValueFrom(
      this.httpService.get(url, {
        responseType: 'arraybuffer',
        timeout: 30000,
      }),
    );

    const data = Buffer.from(response.data);

    // Cache historical imagery for longer (1 day) since it won't change
    const ttl = request.time ? 86400 : this.cacheTtl;
    await this.cacheService.set(cacheKey, data.toString('base64'), ttl);

    return {
      data,
      contentType: layerInfo.format,
    };
  }

  /**
   * Fetch tile without caching - for direct storage
   */
  async fetchTileRaw(
    layer: string,
    request: RasterTileRequest,
  ): Promise<{ data: Buffer; contentType: string }> {
    const layerInfo = this.getLayerInfo().find((l) => l.name === layer);
    if (!layerInfo) {
      throw new Error(`Layer ${layer} not found`);
    }

    const url = this.buildWmsUrl(layerInfo, request);
    this.logger.debug(`Fetching raw tile: ${url}`);

    const response = await firstValueFrom(
      this.httpService.get(url, {
        responseType: 'arraybuffer',
        timeout: 60000, // Longer timeout for historical fetches
      }),
    );

    return {
      data: Buffer.from(response.data),
      contentType: layerInfo.format,
    };
  }

  protected buildWmsUrl(layer: WmsLayerInfo, request: RasterTileRequest): string {
    const params = new URLSearchParams({
      service: 'WMS',
      version: '1.3.0',
      request: 'GetMap',
      layers: layer.layer,
      bbox: request.bbox,
      width: request.width.toString(),
      height: request.height.toString(),
      crs: request.srs || 'EPSG:4326',
      format: request.format || layer.format,
      transparent: layer.transparent.toString(),
    });

    // Add TIME parameter for historical imagery (ISO 8601)
    if (request.time) {
      params.append('time', request.time);
    }

    return `${layer.baseUrl}?${params.toString()}`;
  }
}

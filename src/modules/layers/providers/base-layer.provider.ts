import { Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import {
  LayerProvider,
  LayerResponse,
  GeoJSONFeatureCollection,
} from '@/common/types/layer-types';
import { CacheService } from '@/infra/cache/cache.service';
import { CACHE_TTL, CACHE_KEYS } from '@/common/constants/cache-ttl.constants';
import { Env } from '@/config/env';

export abstract class BaseLayerProvider {
  protected readonly logger: Logger;
  protected readonly cacheTtl: number;

  constructor(
    protected readonly httpService: HttpService,
    protected readonly configService: ConfigService<Env, true>,
    protected readonly cacheService: CacheService,
    protected readonly provider: LayerProvider,
  ) {
    this.logger = new Logger(this.constructor.name);
    this.cacheTtl = CACHE_TTL[provider];
  }

  protected abstract fetchData(
    ...args: unknown[]
  ): Promise<GeoJSONFeatureCollection | object>;

  protected buildCacheKey(paramsHash?: string): string {
    return CACHE_KEYS.liveLayer(this.provider, paramsHash);
  }

  protected hashParams(params: object): string {
    const sortedKeys = Object.keys(params).sort();
    const sortedParams = sortedKeys
      .map((key) => `${key}=${params[key as keyof typeof params]}`)
      .join('&');
    return Buffer.from(sortedParams).toString('base64url').substring(0, 16);
  }

  async execute(...args: unknown[]): Promise<LayerResponse> {
    const paramsHash =
      args.length > 0 ? this.hashParams(args[0] as object) : undefined;
    const cacheKey = this.buildCacheKey(paramsHash);

    // Check cache first
    const cached = await this.cacheService.get<LayerResponse>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for ${this.provider}`);
      return {
        ...cached,
        // metadata: { ...cached.metadata, cached: true },
      };
    }

    // Fetch fresh data
    this.logger.debug(`Cache miss for ${this.provider}, fetching fresh data`);
    const startTime = Date.now();

    try {
      const data = await this.fetchData(...args);
      const featureCollection = data as GeoJSONFeatureCollection;
      const count = featureCollection.features?.length;

      const response: LayerResponse = {
        provider: this.provider,
        data,
        timestamp: new Date(),
        count,
        metadata: {
          source: this.constructor.name,
          cacheTTL: this.cacheTtl,
          cached: false,
        },
      };

      // Cache the response
      await this.cacheService.set(cacheKey, response, this.cacheTtl);
      this.logger.debug(
        `Fetched ${this.provider} in ${Date.now() - startTime}ms, ${count} features`,
      );

      return response;
    } catch (error) {
      this.logger.error(`Failed to fetch ${this.provider}: ${error}`);
      throw error;
    }
  }

  protected async httpGet<T>(url: string, config?: object): Promise<T> {
    const response = await firstValueFrom(
      this.httpService.get<T>(url, {
        timeout: 30000,
        ...config,
      }),
    );
    return response.data;
  }
}

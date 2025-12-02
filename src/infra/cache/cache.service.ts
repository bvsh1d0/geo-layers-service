import { Injectable, Inject, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { REDIS_CLIENT } from './cache.module';
import { Env } from '@/config/env';

const fakeRedis = {
  get: async (_key: string) => null,
  set: async (_key: string, _value: string) => null,
  setex: async (_key: string, _ttl: number, _value: string) => null,
  del: async (..._keys: string[]) => 0,
  keys: async (_pattern: string) => [],
  exists: async (_key: string) => 0,
  ttl: async (_key: string) => -1,
  ping: async () => 'PONG',
};

@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);
  private readonly prefix: string;

  private readonly redis = fakeRedis;

  constructor(
    // @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly configService: ConfigService<Env, true>,
  ) {
    this.prefix =
      configService.get('CACHE_PREFIX', { infer: true }) || 'geo-layers';
  }

  private buildKey(key: string): string {
    return `${this.prefix}:${key}`;
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const data = await this.redis.get(this.buildKey(key));
      if (!data) return null;
      return JSON.parse(data) as T;
    } catch (error) {
      this.logger.error(`Cache get error for key ${key}: ${error}`);
      return null;
    }
  }

  async set<T>(key: string, value: T, ttl?: number): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      const fullKey = this.buildKey(key);

      if (ttl) {
        await this.redis.setex(fullKey, ttl, serialized);
      } else {
        await this.redis.set(fullKey, serialized);
      }
    } catch (error) {
      this.logger.error(`Cache set error for key ${key}: ${error}`);
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.redis.del(this.buildKey(key));
    } catch (error) {
      this.logger.error(`Cache del error for key ${key}: ${error}`);
    }
  }

  async delPattern(pattern: string): Promise<number> {
    try {
      const keys = await this.redis.keys(this.buildKey(pattern));
      if (keys.length === 0) return 0;
      return await this.redis.del(...keys);
    } catch (error) {
      this.logger.error(
        `Cache delPattern error for pattern ${pattern}: ${error}`,
      );
      return 0;
    }
  }

  async getTtl(key: string): Promise<number> {
    try {
      return await this.redis.ttl(this.buildKey(key));
    } catch (error) {
      this.logger.error(`Cache getTtl error for key ${key}: ${error}`);
      return -1;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.redis.exists(this.buildKey(key));
      return result === 1;
    } catch (error) {
      this.logger.error(`Cache exists error for key ${key}: ${error}`);
      return false;
    }
  }

  async ping(): Promise<boolean> {
    try {
      const result = await this.redis.ping();
      return result === 'PONG';
    } catch (error) {
      this.logger.error(`Cache ping error: ${error}`);
      return false;
    }
  }
}

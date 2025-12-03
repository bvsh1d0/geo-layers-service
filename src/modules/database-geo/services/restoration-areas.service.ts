import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RestorationArea } from '../entities';
import { CacheService } from '@/infra/cache/cache.service';

export interface RestorationAreaDetails {
  id: string;
  name: string | null;
  areaHa: number;
}

@Injectable()
export class RestorationAreasService {
  private readonly logger = new Logger(RestorationAreasService.name);
  private readonly cacheTtl = 3600; // 1 hour

  constructor(
    @InjectRepository(RestorationArea)
    private readonly restorationAreaRepo: Repository<RestorationArea>,
    private readonly cacheService: CacheService,
  ) {}

  async getDetails(id: string): Promise<RestorationAreaDetails> {
    const cacheKey = `db:restoration-area:${id}`;
    const cached = await this.cacheService.get<RestorationAreaDetails>(cacheKey);
    if (cached) {
      return cached;
    }

    const area = await this.restorationAreaRepo
      .createQueryBuilder('ra')
      .where('ra.id = :id', { id })
      .getOne();

    if (!area) {
      throw new NotFoundException(`Restoration area not found: ${id}`);
    }

    const result: RestorationAreaDetails = {
      id: area.id,
      name: area.name,
      areaHa: area.areaHa,
    };

    await this.cacheService.set(cacheKey, result, this.cacheTtl);
    return result;
  }

  async findByPoint(lng: number, lat: number): Promise<RestorationArea[]> {
    return this.restorationAreaRepo
      .createQueryBuilder('ra')
      .where('ST_Contains(ra.geometry, ST_SetSRID(ST_Point(:lng, :lat), 4326))', {
        lng,
        lat,
      })
      .getMany();
  }

  async findByBbox(
    minLng: number,
    minLat: number,
    maxLng: number,
    maxLat: number,
  ): Promise<RestorationArea[]> {
    return this.restorationAreaRepo
      .createQueryBuilder('ra')
      .where(
        'ra.geometry && ST_MakeEnvelope(:minLng, :minLat, :maxLng, :maxLat, 4326)',
        { minLng, minLat, maxLng, maxLat },
      )
      .getMany();
  }

  async getAsGeoJSON(id: string) {
    const result = await this.restorationAreaRepo
      .createQueryBuilder('ra')
      .select([
        'ra.id',
        'ra.name',
        'ra.area_ha',
      ])
      .addSelect('ST_AsGeoJSON(ra.geometry)::json', 'geometry')
      .where('ra.id = :id', { id })
      .getRawOne();

    if (!result) {
      throw new NotFoundException(`Restoration area not found: ${id}`);
    }

    return {
      type: 'Feature',
      geometry: result.geometry,
      properties: {
        id: result.ra_id,
        name: result.ra_name,
        areaHa: result.area_ha,
      },
    };
  }

  async getAllAsGeoJSON(limit = 1000) {
    const results = await this.restorationAreaRepo
      .createQueryBuilder('ra')
      .select([
        'ra.id',
        'ra.name',
        'ra.area_ha',
      ])
      .addSelect('ST_AsGeoJSON(ra.geometry)::json', 'geometry')
      .limit(limit)
      .getRawMany();

    return {
      type: 'FeatureCollection',
      features: results.map((result) => ({
        type: 'Feature',
        geometry: result.geometry,
        properties: {
          id: result.ra_id,
          name: result.ra_name,
          areaHa: result.area_ha,
        },
      })),
    };
  }
}

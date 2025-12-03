import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Property } from '../entities';
import { CacheService } from '@/infra/cache/cache.service';

export interface PropertyDetails {
  id: string;
  ibiCode: string;
  name: string | null;
  areaHa: number;
}

@Injectable()
export class PropertiesService {
  private readonly logger = new Logger(PropertiesService.name);
  private readonly cacheTtl = 3600; // 1 hour

  constructor(
    @InjectRepository(Property)
    private readonly propertyRepo: Repository<Property>,
    private readonly cacheService: CacheService,
  ) {}

  async getDetails(id: string): Promise<PropertyDetails> {
    const cacheKey = `db:property:${id}`;
    const cached = await this.cacheService.get<PropertyDetails>(cacheKey);
    if (cached) {
      return cached;
    }

    const property = await this.propertyRepo
      .createQueryBuilder('p')
      .where('p.id = :id OR p.ibi_code = :id', { id })
      .getOne();

    if (!property) {
      throw new NotFoundException(`Property not found: ${id}`);
    }

    const result: PropertyDetails = {
      id: property.id,
      ibiCode: property.ibiCode,
      name: property.name,
      areaHa: property.areaHa,
    };

    await this.cacheService.set(cacheKey, result, this.cacheTtl);
    return result;
  }

  async findByPoint(lng: number, lat: number): Promise<Property[]> {
    return this.propertyRepo
      .createQueryBuilder('p')
      .where('ST_Contains(p.geometry, ST_SetSRID(ST_Point(:lng, :lat), 4326))', {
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
  ): Promise<Property[]> {
    return this.propertyRepo
      .createQueryBuilder('p')
      .where(
        'p.geometry && ST_MakeEnvelope(:minLng, :minLat, :maxLng, :maxLat, 4326)',
        { minLng, minLat, maxLng, maxLat },
      )
      .getMany();
  }

  async getAsGeoJSON(id: string) {
    const result = await this.propertyRepo
      .createQueryBuilder('p')
      .select([
        'p.id',
        'p.ibi_code as ibi_code',
        'p.name',
        'p.area_ha',
      ])
      .addSelect('ST_AsGeoJSON(p.geometry)::json', 'geometry')
      .where('p.id = :id OR p.ibi_code = :id', { id })
      .getRawOne();

    if (!result) {
      throw new NotFoundException(`Property not found: ${id}`);
    }

    return {
      type: 'Feature',
      geometry: result.geometry,
      properties: {
        id: result.p_id,
        ibiCode: result.ibi_code,
        name: result.p_name,
        areaHa: result.area_ha,
      },
    };
  }

  async getAllAsGeoJSON(limit = 1000) {
    const results = await this.propertyRepo
      .createQueryBuilder('p')
      .select([
        'p.id',
        'p.ibi_code as ibi_code',
        'p.name',
        'p.area_ha',
      ])
      .addSelect('ST_AsGeoJSON(p.geometry)::json', 'geometry')
      .limit(limit)
      .getRawMany();

    return {
      type: 'FeatureCollection',
      features: results.map((result) => ({
        type: 'Feature',
        geometry: result.geometry,
        properties: {
          id: result.p_id,
          ibiCode: result.ibi_code,
          name: result.p_name,
          areaHa: result.area_ha,
        },
      })),
    };
  }
}

import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Soil } from '../entities';
import { CacheService } from '@/infra/cache/cache.service';

export interface SoilDetails {
  id: string;
  soilId: string;
  areaHa: number;
}

@Injectable()
export class SoilsService {
  private readonly logger = new Logger(SoilsService.name);
  private readonly cacheTtl = 3600; // 1 hour

  constructor(
    @InjectRepository(Soil)
    private readonly soilRepo: Repository<Soil>,
    private readonly cacheService: CacheService,
  ) {}

  async getDetails(id: string): Promise<SoilDetails> {
    const cacheKey = `db:soil:${id}`;
    const cached = await this.cacheService.get<SoilDetails>(cacheKey);
    if (cached) {
      return cached;
    }

    const soil = await this.soilRepo
      .createQueryBuilder('s')
      .where('s.id = :id OR s.soil_id = :id', { id })
      .getOne();

    if (!soil) {
      throw new NotFoundException(`Soil not found: ${id}`);
    }

    const result: SoilDetails = {
      id: soil.id,
      soilId: soil.soilId,
      areaHa: soil.areaHa,
    };

    await this.cacheService.set(cacheKey, result, this.cacheTtl);
    return result;
  }

  async findByPoint(lng: number, lat: number): Promise<Soil[]> {
    return this.soilRepo
      .createQueryBuilder('s')
      .where('ST_Contains(s.geometry, ST_SetSRID(ST_Point(:lng, :lat), 4326))', {
        lng,
        lat,
      })
      .getMany();
  }

  async getAsGeoJSON(id: string) {
    const result = await this.soilRepo
      .createQueryBuilder('s')
      .select(['s.id', 's.soil_id as soil_id', 's.area_ha'])
      .addSelect('ST_AsGeoJSON(s.geometry)::json', 'geometry')
      .where('s.id = :id OR s.soil_id = :id', { id })
      .getRawOne();

    if (!result) {
      throw new NotFoundException(`Soil not found: ${id}`);
    }

    return {
      type: 'Feature',
      geometry: result.geometry,
      properties: {
        id: result.s_id,
        soilId: result.soil_id,
        areaHa: result.area_ha,
      },
    };
  }
}

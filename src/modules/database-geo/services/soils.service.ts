import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Soil, SoilForestHistory } from '../entities';
import { CacheService } from '@/infra/cache/cache.service';

export interface SoilDetails {
  id: string;
  soilId: string;
  areaHa: number;
  geometry?: object;
  forestHistory: {
    year: number;
    forestAreaHa: number;
    forestPercent: number | null;
  }[];
}

export interface SoilForestHistoryQuery {
  id: string;
  startYear?: number;
  endYear?: number;
}

@Injectable()
export class SoilsService {
  private readonly logger = new Logger(SoilsService.name);
  private readonly cacheTtl = 3600; // 1 hour

  constructor(
    @InjectRepository(Soil)
    private readonly soilRepo: Repository<Soil>,
    @InjectRepository(SoilForestHistory)
    private readonly forestHistoryRepo: Repository<SoilForestHistory>,
    private readonly cacheService: CacheService,
  ) {}

  async getDetails(id: string, includeGeometry = false): Promise<SoilDetails> {
    const cacheKey = `db:soil:${id}:${includeGeometry}`;
    const cached = await this.cacheService.get<SoilDetails>(cacheKey);
    if (cached) {
      return cached;
    }

    const queryBuilder = this.soilRepo
      .createQueryBuilder('s')
      .leftJoinAndSelect('s.forestHistory', 'fh')
      .where('s.id = :id OR s.soil_id = :id', { id });

    if (includeGeometry) {
      queryBuilder.addSelect('ST_AsGeoJSON(s.geometry)', 'geometry_json');
    }

    const soil = await queryBuilder.getOne();

    if (!soil) {
      throw new NotFoundException(`Soil not found: ${id}`);
    }

    const result: SoilDetails = {
      id: soil.id,
      soilId: soil.soilId,
      areaHa: soil.areaHa,
      forestHistory: soil.forestHistory?.map((fh) => ({
        year: fh.year,
        forestAreaHa: fh.forestAreaHa,
        forestPercent: fh.forestPercent,
      })) || [],
    };

    await this.cacheService.set(cacheKey, result, this.cacheTtl);
    return result;
  }

  async getForestHistory(query: SoilForestHistoryQuery) {
    const cacheKey = `db:soil:fh:${query.id}:${query.startYear || ''}:${query.endYear || ''}`;
    const cached = await this.cacheService.get(cacheKey);
    if (cached) {
      return cached;
    }

    const qb = this.forestHistoryRepo
      .createQueryBuilder('fh')
      .innerJoin('fh.soil', 's')
      .where('s.id = :id OR s.soil_id = :id', { id: query.id })
      .orderBy('fh.year', 'ASC');

    if (query.startYear) {
      qb.andWhere('fh.year >= :startYear', { startYear: query.startYear });
    }
    if (query.endYear) {
      qb.andWhere('fh.year <= :endYear', { endYear: query.endYear });
    }

    const history = await qb.getMany();

    const result = history.map((fh) => ({
      year: fh.year,
      forestAreaHa: fh.forestAreaHa,
      forestPercent: fh.forestPercent,
    }));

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

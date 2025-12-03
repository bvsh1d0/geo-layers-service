import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Hydroshed } from '../entities';
import { CacheService } from '@/infra/cache/cache.service';

export interface HydroshedDetails {
  id: string;
  hybasId: string;
  subArea: number;
  upArea: number;
  areaHa: number;
}

@Injectable()
export class HydroshedsService {
  private readonly logger = new Logger(HydroshedsService.name);
  private readonly cacheTtl = 3600; // 1 hour

  constructor(
    @InjectRepository(Hydroshed)
    private readonly hydroshedRepo: Repository<Hydroshed>,
    private readonly cacheService: CacheService,
  ) {}

  async getDetails(id: string): Promise<HydroshedDetails> {
    const cacheKey = `db:hydroshed:${id}`;
    const cached = await this.cacheService.get<HydroshedDetails>(cacheKey);
    if (cached) {
      return cached;
    }

    const hydroshed = await this.hydroshedRepo
      .createQueryBuilder('h')
      .where('h.id = :id OR h.hybas_id = :id', { id })
      .getOne();

    if (!hydroshed) {
      throw new NotFoundException(`Hydroshed not found: ${id}`);
    }

    const result: HydroshedDetails = {
      id: hydroshed.id,
      hybasId: hydroshed.hybasId,
      subArea: hydroshed.subArea,
      upArea: hydroshed.upArea,
      areaHa: hydroshed.areaHa,
    };

    await this.cacheService.set(cacheKey, result, this.cacheTtl);
    return result;
  }

  async findByPoint(lng: number, lat: number): Promise<Hydroshed[]> {
    return this.hydroshedRepo
      .createQueryBuilder('h')
      .where('ST_Contains(h.geometry, ST_SetSRID(ST_Point(:lng, :lat), 4326))', {
        lng,
        lat,
      })
      .getMany();
  }

  async getAsGeoJSON(id: string) {
    const result = await this.hydroshedRepo
      .createQueryBuilder('h')
      .select([
        'h.id',
        'h.hybas_id as hybas_id',
        'h.sub_area',
        'h.up_area',
        'h.area_ha',
      ])
      .addSelect('ST_AsGeoJSON(h.geometry)::json', 'geometry')
      .where('h.id = :id OR h.hybas_id = :id', { id })
      .getRawOne();

    if (!result) {
      throw new NotFoundException(`Hydroshed not found: ${id}`);
    }

    return {
      type: 'Feature',
      geometry: result.geometry,
      properties: {
        id: result.h_id,
        hybasId: result.hybas_id,
        subArea: result.sub_area,
        upArea: result.up_area,
        areaHa: result.area_ha,
      },
    };
  }
}

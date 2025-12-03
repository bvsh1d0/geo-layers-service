import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Hydroshed, Soil } from '../database-geo/entities';
import { CacheService } from '@/infra/cache/cache.service';

export interface TileParams {
  z: number;
  x: number;
  y: number;
}

export type LayerName = 'hydrosheds' | 'soils' | 'properties' | 'restoration_areas';

@Injectable()
export class VectorTilesService {
  private readonly logger = new Logger(VectorTilesService.name);
  private readonly cacheTtl = 3600; // 1 hour

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Hydroshed)
    private readonly hydroshedRepo: Repository<Hydroshed>,
    @InjectRepository(Soil)
    private readonly soilRepo: Repository<Soil>,
    private readonly cacheService: CacheService,
  ) {}

  /**
   * Get MVT tile for a specific layer
   */
  async getTile(layer: LayerName, params: TileParams): Promise<Buffer> {
    const cacheKey = `mvt:${layer}:${params.z}:${params.x}:${params.y}`;
    const cached = await this.cacheService.get<string>(cacheKey);
    if (cached) {
      return Buffer.from(cached, 'base64');
    }

    let tile: Buffer;

    switch (layer) {
      case 'hydrosheds':
        tile = await this.getHydroshedsTile(params);
        break;
      case 'soils':
        tile = await this.getSoilsTile(params);
        break;
      case 'properties':
        tile = await this.getPropertiesTile(params);
        break;
      case 'restoration_areas':
        tile = await this.getRestorationAreasTile(params);
        break;
      default:
        throw new Error(`Unknown layer: ${layer}`);
    }

    // Cache as base64 string
    await this.cacheService.set(cacheKey, tile.toString('base64'), this.cacheTtl);
    return tile;
  }

  private async getHydroshedsTile(params: TileParams): Promise<Buffer> {
    const { z, x, y } = params;

    const result = await this.dataSource.query(
      `
      WITH mvtgeom AS (
        SELECT
          ST_AsMVTGeom(
            ST_Transform(h.geometry, 3857),
            ST_TileEnvelope($1, $2, $3),
            4096,
            256,
            true
          ) AS geom,
          h.id,
          h.hybas_id,
          h.sub_area,
          h.up_area,
          h.area_ha
        FROM hydrosheds h
        WHERE h.geometry && ST_Transform(ST_TileEnvelope($1, $2, $3), 4326)
          AND ST_Intersects(h.geometry, ST_Transform(ST_TileEnvelope($1, $2, $3), 4326))
      )
      SELECT ST_AsMVT(mvtgeom.*, 'hydrosheds', 4096) AS mvt
      FROM mvtgeom;
      `,
      [z, x, y],
    );

    return result[0]?.mvt || Buffer.alloc(0);
  }

  private async getSoilsTile(params: TileParams): Promise<Buffer> {
    const { z, x, y } = params;

    const result = await this.dataSource.query(
      `
      WITH mvtgeom AS (
        SELECT
          ST_AsMVTGeom(
            ST_Transform(s.geometry, 3857),
            ST_TileEnvelope($1, $2, $3),
            4096,
            256,
            true
          ) AS geom,
          s.id,
          s.soil_id,
          s.area_ha
        FROM soils s
        WHERE s.geometry && ST_Transform(ST_TileEnvelope($1, $2, $3), 4326)
          AND ST_Intersects(s.geometry, ST_Transform(ST_TileEnvelope($1, $2, $3), 4326))
      )
      SELECT ST_AsMVT(mvtgeom.*, 'soils', 4096) AS mvt
      FROM mvtgeom;
      `,
      [z, x, y],
    );

    return result[0]?.mvt || Buffer.alloc(0);
  }

  private async getPropertiesTile(params: TileParams): Promise<Buffer> {
    const { z, x, y } = params;

    const result = await this.dataSource.query(
      `
      WITH mvtgeom AS (
        SELECT
          ST_AsMVTGeom(
            ST_Transform(p.geometry, 3857),
            ST_TileEnvelope($1, $2, $3),
            4096,
            256,
            true
          ) AS geom,
          p.id,
          p.ibi_code,
          p.name,
          p.area_ha
        FROM properties p
        WHERE p.geometry && ST_Transform(ST_TileEnvelope($1, $2, $3), 4326)
          AND ST_Intersects(p.geometry, ST_Transform(ST_TileEnvelope($1, $2, $3), 4326))
      )
      SELECT ST_AsMVT(mvtgeom.*, 'properties', 4096) AS mvt
      FROM mvtgeom;
      `,
      [z, x, y],
    );

    return result[0]?.mvt || Buffer.alloc(0);
  }

  private async getRestorationAreasTile(params: TileParams): Promise<Buffer> {
    const { z, x, y } = params;

    const result = await this.dataSource.query(
      `
      WITH mvtgeom AS (
        SELECT
          ST_AsMVTGeom(
            ST_Transform(ra.geometry, 3857),
            ST_TileEnvelope($1, $2, $3),
            4096,
            256,
            true
          ) AS geom,
          ra.id,
          ra.name,
          ra.area_ha
        FROM restoration_areas ra
        WHERE ra.geometry && ST_Transform(ST_TileEnvelope($1, $2, $3), 4326)
          AND ST_Intersects(ra.geometry, ST_Transform(ST_TileEnvelope($1, $2, $3), 4326))
      )
      SELECT ST_AsMVT(mvtgeom.*, 'restoration_areas', 4096) AS mvt
      FROM mvtgeom;
      `,
      [z, x, y],
    );

    return result[0]?.mvt || Buffer.alloc(0);
  }

  /**
   * Get available layers
   */
  getAvailableLayers(): { name: LayerName; table: string; description: string }[] {
    return [
      {
        name: 'hydrosheds',
        table: 'hydrosheds',
        description: 'HydroSHEDS watershed boundaries',
      },
      {
        name: 'soils',
        table: 'soils',
        description: 'Soil classification polygons',
      },
      {
        name: 'properties',
        table: 'properties',
        description: 'Property boundaries with IBI codes',
      },
      {
        name: 'restoration_areas',
        table: 'restoration_areas',
        description: 'Restoration area polygons',
      },
    ];
  }
}

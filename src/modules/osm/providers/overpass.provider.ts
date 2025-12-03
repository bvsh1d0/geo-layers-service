import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import * as osmtogeojson from 'osmtogeojson';
import { FeatureCollection } from 'geojson';
import { CacheService } from '@/infra/cache/cache.service';
import { OsmQueryDto, OsmBbox, OSM_LAYERS, OsmLayer } from '../dto';

interface OverpassResponse {
  version: number;
  generator: string;
  osm3s: {
    timestamp_osm_base: string;
    copyright: string;
  };
  elements: any[];
}

@Injectable()
export class OverpassProvider {
  private readonly logger = new Logger(OverpassProvider.name);
  private readonly overpassUrl: string;
  private readonly defaultTimeout: number;
  private readonly cacheTtl: number;

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    private readonly cacheService: CacheService,
  ) {
    this.overpassUrl =
      this.configService.get('OVERPASS_API_URL') ||
      'https://overpass-api.de/api/interpreter';
    this.defaultTimeout = 25;
    this.cacheTtl = 3600; // 1 hour default
  }

  /**
   * Query OSM features within a bounding box
   */
  async getFeatures(dto: OsmQueryDto): Promise<FeatureCollection> {
    const bbox = new OsmBbox(dto.minLat, dto.minLon, dto.maxLat, dto.maxLon);

    if (!bbox.isValid()) {
      throw new BadRequestException(
        'Bounding box too large. Maximum size is 1° x 1°',
      );
    }

    const layers = this.parseLayers(dto.layers);
    if (layers.length === 0) {
      throw new BadRequestException('At least one valid layer is required');
    }

    // Check cache first
    const cacheKey = this.buildCacheKey(bbox, layers);
    const cached = await this.cacheService.get<FeatureCollection>(cacheKey);
    if (cached) {
      this.logger.debug(`Cache hit for OSM query: ${cacheKey}`);
      return cached;
    }

    // Build and execute Overpass query
    const timeout = dto.timeout || this.defaultTimeout;
    const query = this.buildOverpassQuery(bbox, layers, timeout);

    this.logger.debug(`Executing Overpass query for layers: ${layers.join(', ')}`);

    const osmData = await this.executeQuery(query, timeout);
    const geojson = this.convertToGeoJSON(osmData);

    // Cache the result
    const ttl = this.calculateTtl(dto.zoom);
    await this.cacheService.set(cacheKey, geojson, ttl);

    this.logger.log(
      `OSM query returned ${geojson.features.length} features for ${layers.join(', ')}`,
    );

    return geojson;
  }

  /**
   * Get list of available OSM layers
   */
  getAvailableLayers(): OsmLayer[] {
    return [...OSM_LAYERS];
  }

  /**
   * Parse and validate layer string
   */
  private parseLayers(layersStr: string): OsmLayer[] {
    const requestedLayers = layersStr.split(',').map((l) => l.trim().toLowerCase());
    return requestedLayers.filter((l): l is OsmLayer =>
      OSM_LAYERS.includes(l as OsmLayer),
    );
  }

  /**
   * Build Overpass QL query
   */
  private buildOverpassQuery(
    bbox: OsmBbox,
    layers: OsmLayer[],
    timeout: number,
  ): string {
    const bboxStr = bbox.toOverpassString();

    // Query nodes, ways, and relations for each layer
    const queryParts = layers.map(
      (layer) =>
        `node["${layer}"](${bboxStr});way["${layer}"](${bboxStr});relation["${layer}"](${bboxStr});`,
    );

    // Construct full query with output format and timeout
    return `[out:json][timeout:${timeout}];(${queryParts.join('')});out body;>;out skel qt;`;
  }

  /**
   * Execute Overpass API query
   */
  private async executeQuery(
    query: string,
    timeout: number,
  ): Promise<OverpassResponse> {
    try {
      const response = await firstValueFrom(
        this.httpService.post<OverpassResponse>(
          this.overpassUrl,
          `data=${encodeURIComponent(query)}`,
          {
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            timeout: (timeout + 5) * 1000, // Add 5 seconds buffer to client timeout
          },
        ),
      );

      return response.data;
    } catch (error: any) {
      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        throw new BadRequestException(
          'Overpass API timeout. Try a smaller bounding box or fewer layers.',
        );
      }

      if (error.response?.status === 429) {
        throw new BadRequestException(
          'Overpass API rate limit exceeded. Please try again later.',
        );
      }

      this.logger.error(`Overpass query failed: ${error.message}`);
      throw new BadRequestException(
        `Failed to fetch OSM data: ${error.message}`,
      );
    }
  }

  /**
   * Convert OSM JSON to GeoJSON using osmtogeojson
   */
  private convertToGeoJSON(osmData: OverpassResponse): FeatureCollection {
    return osmtogeojson(osmData) as FeatureCollection;
  }

  /**
   * Build cache key for OSM query
   */
  private buildCacheKey(bbox: OsmBbox, layers: OsmLayer[]): string {
    // Round bbox to 4 decimal places for cache key stability
    const roundedBbox = [
      bbox.minLat.toFixed(4),
      bbox.minLon.toFixed(4),
      bbox.maxLat.toFixed(4),
      bbox.maxLon.toFixed(4),
    ].join(',');

    const sortedLayers = [...layers].sort().join(',');
    return `osm:${roundedBbox}:${sortedLayers}`;
  }

  /**
   * Calculate cache TTL based on zoom level
   * Higher zoom = smaller area = shorter TTL (more likely to have changes)
   */
  private calculateTtl(zoom?: number): number {
    if (!zoom) return this.cacheTtl;

    const maxZoom = 19;
    const baseHour = 3600;
    const twentyFourHours = 86400;

    // Higher zoom = shorter TTL
    const ttl = baseHour * (1 + (maxZoom - zoom) / 2);
    return Math.min(ttl, twentyFourHours);
  }
}

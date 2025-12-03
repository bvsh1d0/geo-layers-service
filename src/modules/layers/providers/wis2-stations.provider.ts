import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { BaseLayerProvider } from './base-layer.provider';
import { CacheService } from '@/infra/cache/cache.service';
import {
  LayerProvider,
  GeoJSONFeatureCollection,
} from '@/common/types/layer-types';
import { Env } from '@/config/env';
import { GetWis2StationsQueryDto } from '../dto/get-wis2-stations-query.dto';

interface Wis2Node {
  name: string;
  baseUrl: string;
  collectionId: string;
}

interface Wis2Station {
  wigos_station_identifier: string;
  station_name: string;
  coordinates: [number, number];
  country: string;
  baseUrl: string;
  wis2CollectionId: string;
  properties: Record<string, unknown>;
}

const WIS2_NODES: Wis2Node[] = [
  {
    name: 'USA (SYNOP)',
    baseUrl: 'https://wis2node.globaldata.nws.noaa.gov',
    collectionId: 'synop_features',
  },
  {
    name: 'Brazil',
    baseUrl: 'http://wis2bra.inmet.gov.br/oapi',
    collectionId: 'urn:wmo:md:br-inmet:synop',
  },
  {
    name: 'France',
    baseUrl: 'https://wis2nc-integration.meteo.fr/oapi',
    collectionId: 'urn:wmo:md:fr-meteofrance:synop-hourly',
  },
  {
    name: 'South Korea',
    baseUrl: 'https://wis2box.kma.go.kr/oapi',
    collectionId: 'urn:wmo:md:kr-kma:core.surface-based-observations.synop',
  },
  {
    name: 'Uruguay',
    baseUrl: 'https://w2b.inumet.gub.uy/oapi',
    collectionId: 'urn:wmo:md:uy-inumet:surface-based-observations.synop',
  },
  {
    name: 'India',
    baseUrl: 'https://wis2boxstdby.imd.gov.in/oapi',
    collectionId: 'urn:wmo:md:in-imd:surface-based-observations.synop',
  },
  {
    name: 'Indonesia',
    baseUrl: 'https://wis2node.bmkg.go.id/oapi',
    collectionId: 'urn:wmo:md:id-bmkg:surface-based-observations',
  },
  {
    name: 'South Africa',
    baseUrl: 'https://wis.weathersa.co.za/oapi',
    collectionId: 'urn:wmo:md:za-weathersa:xoeh2t',
  },
  {
    name: 'China',
    baseUrl: 'https://wis2node.wis.cma.cn/oapi',
    collectionId: 'urn:wmo:md:cn-cma:data.core.weather.surface-based-observations',
  },
  {
    name: 'Chile',
    baseUrl: 'https://wischile.meteochile.gob.cl/oapi',
    collectionId: 'urn:wmo:md:cl-meteochile:synop-trihours',
  },
];

@Injectable()
export class Wis2StationsProvider extends BaseLayerProvider {
  private readonly REQUEST_TIMEOUT = 5000;

  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, LayerProvider.WIS2_STATIONS);
  }

  protected async fetchData(
    dto?: GetWis2StationsQueryDto,
  ): Promise<GeoJSONFeatureCollection> {
    const limit = dto?.limit || 100;
    const offset = dto?.offset || 0;

    const allStations = await this.fetchAllStations(limit, offset);

    return {
      type: 'FeatureCollection',
      features: allStations.map((station) => ({
        type: 'Feature' as const,
        geometry: {
          type: 'Point' as const,
          coordinates: station.coordinates,
        },
        properties: {
          wigos_station_identifier: station.wigos_station_identifier,
          name: station.station_name,
          country: station.country,
          baseUrl: station.baseUrl,
          wis2CollectionId: station.wis2CollectionId,
          marketType: 'wis2',
          ...station.properties,
        },
      })),
    };
  }

  private async fetchAllStations(
    limit: number,
    offset: number,
  ): Promise<Wis2Station[]> {
    const fetchPromises = WIS2_NODES.map((node) =>
      this.fetchNodeStations(node, limit, offset),
    );

    const results = await Promise.allSettled(fetchPromises);

    return results
      .filter((result) => result.status === 'fulfilled')
      .map((result) => (result as PromiseFulfilledResult<Wis2Station[]>).value)
      .flat();
  }

  private async fetchNodeStations(
    node: Wis2Node,
    limit: number,
    offset: number,
  ): Promise<Wis2Station[]> {
    try {
      const url = `${node.baseUrl}/collections/${node.collectionId}/items?limit=${limit}&offset=${offset}`;

      const response = await firstValueFrom(
        this.httpService.get(url, {
          timeout: this.REQUEST_TIMEOUT,
          headers: { Accept: 'application/json' },
        }),
      );

      const features = response.data?.features || [];
      const nodeStations: Wis2Station[] = [];

      features.forEach((f: Record<string, unknown>) => {
        const props = f.properties as Record<string, unknown> | undefined;
        const geometry = f.geometry as { coordinates?: number[] } | undefined;

        const stationId =
          props?.wigos_station_identifier ||
          props?.station_identifier ||
          f.id;
        const coords = geometry?.coordinates || [];

        if (stationId && coords.length >= 2) {
          nodeStations.push({
            wigos_station_identifier: String(stationId),
            station_name: String(props?.title || props?.description || 'N/A'),
            coordinates: [coords[0], coords[1]],
            country: node.name,
            baseUrl: node.baseUrl,
            wis2CollectionId: node.collectionId,
            properties: props || {},
          });
        }
      });

      return nodeStations;
    } catch (error) {
      this.logger.warn(`Failed to fetch from WIS2 node ${node.name}: ${error}`);
      return [];
    }
  }
}

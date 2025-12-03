import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { LayerProvider, GeoJSONFeatureCollection, GeoJSONFeature } from '@/common/types/layer-types';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';
import { BaseLayerProvider } from './base-layer.provider';
import { GetLiveFlightsQueryDto } from '../dto';

interface AirplanesLiveResponse {
  ac: Array<{
    hex: string;
    t?: string;
    flight?: string;
    r?: string;
    alt_baro?: number | string;
    alt_geom?: number;
    gs?: number;
    track?: number;
    baro_rate?: number;
    squawk?: string;
    emergency?: string;
    category?: string;
    nav_qnh?: number;
    nav_altitude_mcp?: number;
    nav_altitude_fms?: number;
    nav_heading?: number;
    nav_modes?: string[];
    lat?: number;
    lon?: number;
    nic?: number;
    rc?: number;
    seen_pos?: number;
    version?: number;
    nic_baro?: number;
    nac_p?: number;
    nac_v?: number;
    sil?: number;
    sil_type?: string;
    gva?: number;
    sda?: number;
    mlat?: string[];
    tisb?: string[];
    messages?: number;
    seen?: number;
    rssi?: number;
    dst?: number;
    dir?: number;
  }>;
  msg?: string;
  now?: number;
  total?: number;
  ctime?: number;
  ptime?: number;
}

@Injectable()
export class LiveFlightsProvider extends BaseLayerProvider {
  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, LayerProvider.LIVE_FLIGHTS);
  }

  protected async fetchData(dto: GetLiveFlightsQueryDto): Promise<GeoJSONFeatureCollection> {
    const baseUrl = this.configService.get('AIRPLANES_LIVE_URL', { infer: true });

    const url = `${baseUrl}/${dto.lat}/${dto.lng}/${dto.radius || 250}`;
    const response = await this.httpGet<AirplanesLiveResponse>(url);

    const features: GeoJSONFeature[] = [];

    if (response.ac) {
      for (const aircraft of response.ac) {
        if (aircraft.lat == null || aircraft.lon == null) continue;

        features.push({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [aircraft.lon, aircraft.lat],
          },
          properties: {
            hex: aircraft.hex,
            type: aircraft.t,
            flight: aircraft.flight?.trim(),
            registration: aircraft.r,
            altitudeBaro: aircraft.alt_baro,
            altitudeGeom: aircraft.alt_geom,
            groundSpeed: aircraft.gs,
            track: aircraft.track,
            baroRate: aircraft.baro_rate,
            squawk: aircraft.squawk,
            emergency: aircraft.emergency,
            category: aircraft.category,
            distance: aircraft.dst,
            direction: aircraft.dir,
          },
        });
      }
    }

    return {
      type: 'FeatureCollection',
      features,
    };
  }
}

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
            // Core identifiers
            hex: aircraft.hex,
            type: aircraft.t,
            flight: aircraft.flight?.trim(),
            registration: aircraft.r,
            // Position & movement
            altitudeBaro: aircraft.alt_baro,
            altitudeGeom: aircraft.alt_geom,
            groundSpeed: aircraft.gs,
            track: aircraft.track,
            baroRate: aircraft.baro_rate,
            // Status
            squawk: aircraft.squawk,
            emergency: aircraft.emergency,
            category: aircraft.category,
            distance: aircraft.dst,
            direction: aircraft.dir,
            // Navigation state
            navQnh: aircraft.nav_qnh,
            navAltitudeMcp: aircraft.nav_altitude_mcp,
            navAltitudeFms: aircraft.nav_altitude_fms,
            navHeading: aircraft.nav_heading,
            navModes: aircraft.nav_modes,
            // Position quality metrics
            nic: aircraft.nic,
            rc: aircraft.rc,
            seenPos: aircraft.seen_pos,
            nicBaro: aircraft.nic_baro,
            nacP: aircraft.nac_p,
            nacV: aircraft.nac_v,
            sil: aircraft.sil,
            silType: aircraft.sil_type,
            gva: aircraft.gva,
            sda: aircraft.sda,
            // Signal & tracking
            mlat: aircraft.mlat,
            tisb: aircraft.tisb,
            messages: aircraft.messages,
            seen: aircraft.seen,
            rssi: aircraft.rssi,
            version: aircraft.version,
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

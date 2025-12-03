import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { LayerProvider, GeoJSONFeatureCollection, GeoJSONFeature } from '@/common/types/layer-types';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';
import { BaseLayerProvider } from './base-layer.provider';
import { GetGlobalFlightsQueryDto } from '../dto';

interface OpenSkyResponse {
  time: number;
  states: Array<[
    string,  // icao24
    string | null,  // callsign
    string,  // origin_country
    number | null,  // time_position
    number,  // last_contact
    number | null,  // longitude
    number | null,  // latitude
    number | null,  // baro_altitude
    boolean,  // on_ground
    number | null,  // velocity
    number | null,  // true_track
    number | null,  // vertical_rate
    number[] | null,  // sensors
    number | null,  // geo_altitude
    string | null,  // squawk
    boolean,  // spi
    number,  // position_source
  ]>;
}

@Injectable()
export class GlobalFlightsProvider extends BaseLayerProvider {
  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, LayerProvider.GLOBAL_FLIGHTS);
  }

  protected async fetchData(dto: GetGlobalFlightsQueryDto): Promise<GeoJSONFeatureCollection> {
    const baseUrl = this.configService.get('OPENSKY_NETWORK_URL', { infer: true });

    // Clamp coordinates to valid ranges
    const lamin = Math.max(-90, dto.lamin);
    const lomin = Math.max(-180, dto.lomin);
    const lamax = Math.min(90, dto.lamax);
    const lomax = Math.min(180, dto.lomax);

    const url = `${baseUrl}?lamin=${lamin}&lomin=${lomin}&lamax=${lamax}&lomax=${lomax}`;
    const response = await this.httpGet<OpenSkyResponse>(url);

    const features: GeoJSONFeature[] = [];

    if (response.states) {
      for (const state of response.states) {
        const [
          icao24, callsign, originCountry, timePosition, lastContact,
          longitude, latitude, baroAltitude, onGround, velocity,
          trueTrack, verticalRate, sensors, geoAltitude, squawk,
          spi, positionSource,
        ] = state;

        // Skip if no valid coordinates or callsign
        if (latitude == null || longitude == null || !callsign?.trim()) continue;

        features.push({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [longitude, latitude],
          },
          properties: {
            // Core identifiers
            icao24,
            callsign: callsign?.trim(),
            originCountry,
            // Timestamps
            timePosition,
            lastContact,
            // Position & movement
            baroAltitude,
            geoAltitude,
            onGround,
            velocity,
            trueTrack,
            verticalRate,
            // Status
            squawk,
            spi,
            // Data source info
            positionSource,
            sensors,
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

import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { parse } from 'csv-parse';
import { Readable } from 'node:stream';
import { firstValueFrom } from 'rxjs';
import { BaseLayerProvider } from './base-layer.provider';
import { CacheService } from '@/infra/cache/cache.service';
import {
  LayerProvider,
  GeoJSONFeatureCollection,
} from '@/common/types/layer-types';
import { Env } from '@/config/env';
import { GetWildfiresQueryDto } from '../dto/get-wildfires-query.dto';

interface CSVRow {
  latitude: string;
  longitude: string;
  bright_ti4: string;
  scan: string;
  track: string;
  acq_date: string;
  acq_time: string;
  satellite: string;
  instrument: string;
  confidence: string;
  version: string;
  bright_ti5: string;
  frp: string;
  daynight: string;
}

@Injectable()
export class WildfiresProvider extends BaseLayerProvider {
  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, LayerProvider.WILDFIRES);
  }

  protected async fetchData(
    dto?: GetWildfiresQueryDto,
  ): Promise<GeoJSONFeatureCollection> {
    const days = dto?.days || 7;
    const baseUrl = this.configService.get('WILDFIRES_URL');
    const url = `${baseUrl}/${days}`;

    const response = await firstValueFrom(
      this.httpService.get(url, {
        timeout: 60000,
        headers: { Accept: 'text/csv' },
        responseType: 'stream',
      }),
    );

    return this.parseCSVStream(response.data);
  }

  private async parseCSVStream(
    csvStream: Readable,
  ): Promise<GeoJSONFeatureCollection> {
    return new Promise((resolve, reject) => {
      const features: GeoJSONFeatureCollection['features'] = [];

      csvStream
        .pipe(parse({ columns: true }))
        .on('data', (row: CSVRow) => {
          const feature = this.mapCSVRowToGeoJSONFeature(row);
          if (feature) {
            features.push(feature);
          }
        })
        .on('end', () => {
          resolve({
            type: 'FeatureCollection',
            features,
          });
        })
        .on('error', (error: Error) => {
          reject(error);
        });
    });
  }

  private mapCSVRowToGeoJSONFeature(row: CSVRow) {
    const longitude = parseFloat(row.longitude);
    const latitude = parseFloat(row.latitude);

    if (isNaN(longitude) || isNaN(latitude)) {
      return null;
    }

    return {
      type: 'Feature' as const,
      geometry: {
        type: 'Point' as const,
        coordinates: [longitude, latitude],
      },
      properties: {
        bright_ti4: parseFloat(row.bright_ti4) || null,
        scan: parseFloat(row.scan) || null,
        track: parseFloat(row.track) || null,
        acq_date: row.acq_date,
        acq_time: row.acq_time,
        satellite: row.satellite,
        instrument: row.instrument,
        confidence: row.confidence,
        version: row.version,
        bright_ti5: parseFloat(row.bright_ti5) || null,
        frp: parseFloat(row.frp) || null,
        daynight: row.daynight,
      },
    };
  }
}

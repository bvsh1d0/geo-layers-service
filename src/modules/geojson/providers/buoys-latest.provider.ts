import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { LayerProvider, GeoJSONFeatureCollection, GeoJSONFeature } from '@/common/types/layer-types';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';
import { BaseLayerProvider } from './base-layer.provider';

@Injectable()
export class BuoysLatestProvider extends BaseLayerProvider {
  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, LayerProvider.BUOYS_LATEST);
  }

  protected async fetchData(): Promise<GeoJSONFeatureCollection> {
    const url = this.configService.get('BUOYS_LATEST_URL', { infer: true });
    const textData = await this.httpGet<string>(url, {
      headers: { Accept: 'text/plain' },
      responseType: 'text',
    });

    // Parse text format (whitespace-separated values)
    // NOAA buoy format columns (from standard realtime2 format):
    // STN LAT LON YYYY MM DD hh mm WDIR WSPD GST WVHT DPD APD MWD PRES ATMP WTMP DEWP VIS PTDY TIDE
    const lines = textData.split('\n').filter((line) => line.trim());
    const features: GeoJSONFeature[] = [];

    // Parse header to identify columns dynamically
    let headerColumns: string[] = [];
    for (const line of lines) {
      if (line.startsWith('#')) {
        // Look for the header line (usually starts with #STN or similar)
        if (line.includes('STN') || line.includes('LAT')) {
          headerColumns = line.replace(/^#\s*/, '').trim().split(/\s+/);
        }
        continue;
      }

      const parts = line.trim().split(/\s+/);
      if (parts.length < 5) continue;

      // Standard format: STN LAT LON YYYY MM DD hh mm [measurements...]
      const [stationId, lat, lon, year, month, day, hour, minute, ...measurements] = parts;

      const latitude = parseFloat(lat);
      const longitude = parseFloat(lon);

      if (isNaN(latitude) || isNaN(longitude)) continue;

      // Build properties from remaining columns
      const properties: Record<string, unknown> = {
        stationId,
        latitude,
        longitude,
        year: parseInt(year, 10),
        month: parseInt(month, 10),
        day: parseInt(day, 10),
        hour: parseInt(hour, 10),
        minute: parseInt(minute, 10),
        timestamp: new Date(Date.UTC(
          parseInt(year, 10),
          parseInt(month, 10) - 1,
          parseInt(day, 10),
          parseInt(hour, 10),
          parseInt(minute, 10),
        )).toISOString(),
      };

      // NOAA standard measurement columns (after datetime fields)
      const measurementNames = [
        'windDirection',     // WDIR - Wind direction (degrees)
        'windSpeed',         // WSPD - Wind speed (m/s)
        'gustSpeed',         // GST - Gust speed (m/s)
        'waveHeight',        // WVHT - Significant wave height (m)
        'dominantPeriod',    // DPD - Dominant wave period (s)
        'averagePeriod',     // APD - Average wave period (s)
        'meanWaveDirection', // MWD - Mean wave direction (degrees)
        'pressure',          // PRES - Sea level pressure (hPa)
        'airTemperature',    // ATMP - Air temperature (°C)
        'waterTemperature',  // WTMP - Water temperature (°C)
        'dewPoint',          // DEWP - Dewpoint temperature (°C)
        'visibility',        // VIS - Visibility (nautical miles)
        'pressureTendency',  // PTDY - Pressure tendency (hPa)
        'tide',              // TIDE - Water level (ft)
      ];

      // Map measurements to named properties
      measurements.forEach((value, index) => {
        if (index < measurementNames.length) {
          const parsedValue = parseFloat(value);
          // NOAA uses 'MM' or '99.0' or similar for missing data
          if (!isNaN(parsedValue) && value !== 'MM' && !value.includes('99.00')) {
            properties[measurementNames[index]] = parsedValue;
          }
        }
      });

      features.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [longitude, latitude],
        },
        properties,
      });
    }

    return {
      type: 'FeatureCollection',
      features,
    };
  }
}

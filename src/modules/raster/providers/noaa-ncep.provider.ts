import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { BaseRasterProvider, WmsLayerInfo } from './base-raster.provider';
import { CacheService } from '@/infra/cache/cache.service';
import { Env } from '@/config/env';

/**
 * NOAA NCEP GeoServer WMS Provider
 *
 * Provides access to NOAA National Centers for Environmental Prediction
 * weather radar and hazard data via WMS.
 *
 * Data includes:
 * - Multi-Radar/Multi-Sensor (MRMS) composites
 * - Watches, Warnings, and Advisories
 * - NEXRAD radar products
 *
 * @see https://opengeo.ncep.noaa.gov/geoserver/www/index.html
 */
@Injectable()
export class NoaaNcepProvider extends BaseRasterProvider {
  private static readonly BASE_URL = 'https://opengeo.ncep.noaa.gov/geoserver/wms';

  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    // Short cache TTL (2 min) - radar data updates frequently
    super(httpService, configService, cacheService, 'NOAA NCEP', 120);
  }

  getLayerInfo(): WmsLayerInfo[] {
    return [
      // ==================== CONUS RADAR ====================
      {
        name: 'conus_bref',
        title: 'CONUS Base Reflectivity',
        baseUrl: NoaaNcepProvider.BASE_URL,
        layer: 'conus/conus_bref_qcd',
        format: 'image/png',
        transparent: true,
        cacheTtl: 120,
      },
      {
        name: 'conus_cref',
        title: 'CONUS Composite Reflectivity',
        baseUrl: NoaaNcepProvider.BASE_URL,
        layer: 'conus/conus_cref_qcd',
        format: 'image/png',
        transparent: true,
        cacheTtl: 120,
      },
      {
        name: 'conus_echo_tops',
        title: 'CONUS Enhanced Echo Tops',
        baseUrl: NoaaNcepProvider.BASE_URL,
        layer: 'conus/conus_neet_v18',
        format: 'image/png',
        transparent: true,
        cacheTtl: 120,
      },
      {
        name: 'conus_precip_type',
        title: 'CONUS Precipitation Type',
        baseUrl: NoaaNcepProvider.BASE_URL,
        layer: 'conus/conus_pcpn_typ',
        format: 'image/png',
        transparent: true,
        cacheTtl: 120,
      },

      // ==================== ALASKA RADAR ====================
      {
        name: 'alaska_bref',
        title: 'Alaska Base Reflectivity',
        baseUrl: NoaaNcepProvider.BASE_URL,
        layer: 'alaska/alaska_bref_qcd',
        format: 'image/png',
        transparent: true,
        cacheTtl: 120,
      },
      {
        name: 'alaska_cref',
        title: 'Alaska Composite Reflectivity',
        baseUrl: NoaaNcepProvider.BASE_URL,
        layer: 'alaska/alaska_cref_qcd',
        format: 'image/png',
        transparent: true,
        cacheTtl: 120,
      },

      // ==================== HAWAII RADAR ====================
      {
        name: 'hawaii_bref',
        title: 'Hawaii Base Reflectivity',
        baseUrl: NoaaNcepProvider.BASE_URL,
        layer: 'hawaii/hawaii_bref_qcd',
        format: 'image/png',
        transparent: true,
        cacheTtl: 120,
      },
      {
        name: 'hawaii_cref',
        title: 'Hawaii Composite Reflectivity',
        baseUrl: NoaaNcepProvider.BASE_URL,
        layer: 'hawaii/hawaii_cref_qcd',
        format: 'image/png',
        transparent: true,
        cacheTtl: 120,
      },

      // ==================== CARIBBEAN RADAR ====================
      {
        name: 'carib_bref',
        title: 'Caribbean Base Reflectivity',
        baseUrl: NoaaNcepProvider.BASE_URL,
        layer: 'carib/carib_bref_qcd',
        format: 'image/png',
        transparent: true,
        cacheTtl: 120,
      },
      {
        name: 'carib_cref',
        title: 'Caribbean Composite Reflectivity',
        baseUrl: NoaaNcepProvider.BASE_URL,
        layer: 'carib/carib_cref_qcd',
        format: 'image/png',
        transparent: true,
        cacheTtl: 120,
      },

      // ==================== ALL REGIONS COMPOSITE ====================
      {
        name: 'regions_bref',
        title: 'All Regions Base Reflectivity',
        baseUrl: NoaaNcepProvider.BASE_URL,
        layer: 'regions/regions_bref_qcd',
        format: 'image/png',
        transparent: true,
        cacheTtl: 120,
      },
      {
        name: 'regions_cref',
        title: 'All Regions Composite Reflectivity',
        baseUrl: NoaaNcepProvider.BASE_URL,
        layer: 'regions/regions_cref_qcd',
        format: 'image/png',
        transparent: true,
        cacheTtl: 120,
      },

      // ==================== HAZARDS & WARNINGS ====================
      {
        name: 'hazards',
        title: 'Watches, Warnings & Advisories',
        baseUrl: NoaaNcepProvider.BASE_URL,
        layer: 'wwa/hazards',
        format: 'image/png',
        transparent: true,
        cacheTtl: 120,
      },
    ];
  }

  /**
   * Get layer by region and type for convenience
   */
  getLayerByRegion(region: 'conus' | 'alaska' | 'hawaii' | 'carib' | 'regions', type: 'bref' | 'cref'): WmsLayerInfo | undefined {
    const name = `${region}_${type}`;
    return this.getLayerInfo().find(l => l.name === name);
  }
}

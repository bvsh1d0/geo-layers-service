import { Injectable, Logger } from '@nestjs/common';
import {
  GridData,
  VectorGridData,
  BoundingBox,
  PNGOptions,
  ZonalStats,
  ClipOptions,
  ProcessingResult,
} from './types';
import { GeoJSONFeatureCollection, GeoJSONGeometry } from '@/common/types/layer-types';

@Injectable()
export class ProcessingService {
  private readonly logger = new Logger(ProcessingService.name);

  /**
   * Clip features to a geometry boundary
   */
  async clipToGeometry(
    features: GeoJSONFeatureCollection,
    options: ClipOptions,
  ): Promise<GeoJSONFeatureCollection> {
    const start = Date.now();
    // For now, simple bbox filtering - can extend with turf.js for precise clipping
    const bbox = this.geometryToBbox(options.geometry);

    const clipped = {
      type: 'FeatureCollection' as const,
      features: features.features.filter((f) => {
        const featureBbox = this.geometryToBbox(f.geometry);
        return this.bboxIntersects(featureBbox, bbox);
      }),
    };

    this.logger.debug(
      `Clipped ${features.features.length} → ${clipped.features.length} features in ${Date.now() - start}ms`,
    );
    return clipped;
  }

  /**
   * Calculate zonal statistics for features within a geometry
   */
  async getZonalStats(
    values: number[],
    geometry?: GeoJSONGeometry,
  ): Promise<ZonalStats> {
    const filtered = values.filter((v) => !isNaN(v) && v !== null);

    if (filtered.length === 0) {
      return { count: 0, sum: 0, mean: NaN, min: NaN, max: NaN };
    }

    const sum = filtered.reduce((a, b) => a + b, 0);
    const mean = sum / filtered.length;
    const min = Math.min(...filtered);
    const max = Math.max(...filtered);

    // Standard deviation
    const squaredDiffs = filtered.map((v) => Math.pow(v - mean, 2));
    const avgSquaredDiff = squaredDiffs.reduce((a, b) => a + b, 0) / filtered.length;
    const std = Math.sqrt(avgSquaredDiff);

    return {
      count: filtered.length,
      sum,
      mean,
      min,
      max,
      std,
    };
  }

  /**
   * Convert grid data to PNG buffer
   * Uses sharp for image generation
   */
  async gridToPNG(grid: GridData, options: PNGOptions = {}): Promise<Buffer> {
    const width = options.width || grid.width;
    const height = options.height || grid.height;

    // Get value range for normalization
    const values = Array.isArray(grid.values)
      ? grid.values.flat()
      : Array.from(grid.values);
    const validValues = values.filter(
      (v) => !isNaN(v) && v !== grid.noDataValue,
    );
    const min = Math.min(...validValues);
    const max = Math.max(...validValues);
    const range = max - min || 1;

    // Create RGBA buffer
    const pixels = new Uint8Array(width * height * 4);

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const srcX = Math.floor((x / width) * grid.width);
        const srcY = Math.floor((y / height) * grid.height);
        const srcIdx = srcY * grid.width + srcX;
        const dstIdx = (y * width + x) * 4;

        const value = Array.isArray(grid.values)
          ? grid.values[srcY]?.[srcX]
          : grid.values[srcIdx];

        if (value === grid.noDataValue || isNaN(value)) {
          // Transparent
          pixels[dstIdx] = 0;
          pixels[dstIdx + 1] = 0;
          pixels[dstIdx + 2] = 0;
          pixels[dstIdx + 3] = 0;
        } else {
          // Normalize and apply color scale
          const normalized = (value - min) / range;
          const color = this.valueToColor(normalized, options.colorScale);
          pixels[dstIdx] = color.r;
          pixels[dstIdx + 1] = color.g;
          pixels[dstIdx + 2] = color.b;
          pixels[dstIdx + 3] = options.transparent ? Math.round(color.a * 255) : 255;
        }
      }
    }

    // Use sharp to create PNG
    try {
      const sharp = await import('sharp');
      return sharp
        .default(pixels, {
          raw: {
            width,
            height,
            channels: 4,
          },
        })
        .png()
        .toBuffer();
    } catch (error) {
      this.logger.warn('Sharp not available, returning raw buffer');
      return Buffer.from(pixels);
    }
  }

  /**
   * Calculate wind speed and direction from U/V components
   */
  calculateWindVectors(
    uGrid: GridData,
    vGrid: GridData,
  ): { speed: GridData; direction: GridData } {
    const width = uGrid.width;
    const height = uGrid.height;

    const speedValues = new Float32Array(width * height);
    const directionValues = new Float32Array(width * height);

    const uValues = Array.isArray(uGrid.values) ? uGrid.values.flat() : Array.from(uGrid.values);
    const vValues = Array.isArray(vGrid.values) ? vGrid.values.flat() : Array.from(vGrid.values);

    for (let i = 0; i < width * height; i++) {
      const u = uValues[i];
      const v = vValues[i];

      if (isNaN(u) || isNaN(v)) {
        speedValues[i] = NaN;
        directionValues[i] = NaN;
      } else {
        // Speed = sqrt(u² + v²)
        speedValues[i] = Math.sqrt(u * u + v * v);
        // Direction = atan2(v, u) converted to meteorological convention
        directionValues[i] = (270 - (Math.atan2(v, u) * 180) / Math.PI) % 360;
      }
    }

    return {
      speed: {
        width,
        height,
        bounds: uGrid.bounds,
        values: speedValues,
        unit: 'm/s',
      },
      direction: {
        width,
        height,
        bounds: uGrid.bounds,
        values: directionValues,
        unit: 'degrees',
      },
    };
  }

  /**
   * Interpolate grid value at a specific point
   */
  interpolateAt(grid: GridData, lon: number, lat: number): number {
    const [minX, minY, maxX, maxY] = grid.bounds;

    // Check if point is within bounds
    if (lon < minX || lon > maxX || lat < minY || lat > maxY) {
      return NaN;
    }

    // Calculate grid coordinates
    const x = ((lon - minX) / (maxX - minX)) * (grid.width - 1);
    const y = ((maxY - lat) / (maxY - minY)) * (grid.height - 1);

    // Bilinear interpolation
    const x0 = Math.floor(x);
    const x1 = Math.min(x0 + 1, grid.width - 1);
    const y0 = Math.floor(y);
    const y1 = Math.min(y0 + 1, grid.height - 1);

    const getValue = (gx: number, gy: number) => {
      const idx = gy * grid.width + gx;
      return Array.isArray(grid.values)
        ? grid.values[gy]?.[gx]
        : grid.values[idx];
    };

    const q00 = getValue(x0, y0);
    const q10 = getValue(x1, y0);
    const q01 = getValue(x0, y1);
    const q11 = getValue(x1, y1);

    const xFrac = x - x0;
    const yFrac = y - y0;

    return (
      q00 * (1 - xFrac) * (1 - yFrac) +
      q10 * xFrac * (1 - yFrac) +
      q01 * (1 - xFrac) * yFrac +
      q11 * xFrac * yFrac
    );
  }

  // Helper methods

  private geometryToBbox(geometry: GeoJSONGeometry): BoundingBox {
    const coords = this.flattenCoordinates(geometry.coordinates);
    const lons = coords.filter((_, i) => i % 2 === 0);
    const lats = coords.filter((_, i) => i % 2 === 1);

    return [
      Math.min(...lons),
      Math.min(...lats),
      Math.max(...lons),
      Math.max(...lats),
    ];
  }

  private flattenCoordinates(coords: unknown): number[] {
    if (typeof coords === 'number') return [coords];
    if (Array.isArray(coords)) {
      return coords.flatMap((c) => this.flattenCoordinates(c));
    }
    return [];
  }

  private bboxIntersects(a: BoundingBox, b: BoundingBox): boolean {
    return !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);
  }

  private valueToColor(
    normalized: number,
    colorScale?: { colors: string[]; domain: number[] },
  ): { r: number; g: number; b: number; a: number } {
    // Default: blue-green-yellow-red gradient
    const defaultColors = [
      { r: 0, g: 0, b: 255 }, // Blue
      { r: 0, g: 255, b: 255 }, // Cyan
      { r: 0, g: 255, b: 0 }, // Green
      { r: 255, g: 255, b: 0 }, // Yellow
      { r: 255, g: 0, b: 0 }, // Red
    ];

    const n = Math.max(0, Math.min(1, normalized));
    const idx = n * (defaultColors.length - 1);
    const lower = Math.floor(idx);
    const upper = Math.min(lower + 1, defaultColors.length - 1);
    const t = idx - lower;

    return {
      r: Math.round(defaultColors[lower].r * (1 - t) + defaultColors[upper].r * t),
      g: Math.round(defaultColors[lower].g * (1 - t) + defaultColors[upper].g * t),
      b: Math.round(defaultColors[lower].b * (1 - t) + defaultColors[upper].b * t),
      a: 1,
    };
  }
}

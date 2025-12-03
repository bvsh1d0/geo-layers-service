import { GeoJSONGeometry, GeoJSONFeatureCollection } from '@/common/types/layer-types';

/**
 * Grid data structure for raster-like data (wind, temperature, etc.)
 */
export interface GridData {
  width: number;
  height: number;
  bounds: BoundingBox;
  values: Float32Array | Float64Array | number[][];
  noDataValue?: number;
  unit?: string;
}

/**
 * Vector component grid (for wind u/v, currents, etc.)
 */
export interface VectorGridData {
  u: GridData; // East-west component
  v: GridData; // North-south component
}

/**
 * Bounding box [minX, minY, maxX, maxY]
 */
export type BoundingBox = [number, number, number, number];

/**
 * PNG generation options
 */
export interface PNGOptions {
  width?: number;
  height?: number;
  colorScale?: ColorScale;
  transparent?: boolean;
}

/**
 * Color scale for visualization
 */
export interface ColorScale {
  type: 'linear' | 'diverging' | 'categorical';
  colors: string[];
  domain: number[];
}

/**
 * Zonal statistics result
 */
export interface ZonalStats {
  count: number;
  sum: number;
  mean: number;
  min: number;
  max: number;
  std?: number;
}

/**
 * Clip operation options
 */
export interface ClipOptions {
  geometry: GeoJSONGeometry;
  allTouched?: boolean;
}

/**
 * STAC-inspired item metadata
 */
export interface AssetMetadata {
  datetime: string;
  bbox: BoundingBox;
  properties: Record<string, unknown>;
}

/**
 * Processing result wrapper
 */
export interface ProcessingResult<T> {
  data: T;
  metadata: AssetMetadata;
  processingTime: number;
}

export enum LayerProvider {
  VOLCANOES = 'volcanoes',
  ACTIVE_VOLCANOES = 'active_volcanoes',
  WILDFIRES = 'wildfires',
  ACTIVE_STORMS = 'active_storms',
  RECENT_STORMS = 'recent_storms',
  EARTHQUAKES = 'earthquakes',
  BUOYS_RECENT = 'buoys_recent',
  BUOYS_LATEST = 'buoys_latest',
  NWS_WEATHER_STATIONS = 'nws_weather_stations',
  AZOS_WEATHER_NETWORK = 'azos_weather_network',
  WIS2_STATIONS = 'wis2_stations',
  GLOBAL_FLIGHTS = 'global_flights',
  LIVE_FLIGHTS = 'live_flights',
  FLIGHT_SCHEDULE = 'flight_schedule',
}

export interface LayerResponse {
  provider: LayerProvider;
  data: GeoJSONFeatureCollection | object;
  timestamp: Date;
  count?: number;
  metadata?: LayerMetadata;
}

export interface LayerMetadata {
  source: string;
  cacheTTL: number;
  cached: boolean;
  snapshotId?: string;
}

export interface GeoJSONFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJSONFeature[];
}

export interface GeoJSONFeature {
  type: 'Feature';
  geometry: GeoJSONGeometry;
  properties: Record<string, unknown>;
  id?: string | number;
}

export interface GeoJSONGeometry {
  type: 'Point' | 'LineString' | 'Polygon' | 'MultiPoint' | 'MultiLineString' | 'MultiPolygon';
  coordinates: number[] | number[][] | number[][][] | number[][][][];
}

// Query parameter interfaces
export interface EarthquakeQueryParams {
  startTime: string;
  endTime: string;
  minMagnitude?: number;
}

export interface WildfireQueryParams {
  days?: number;
}

export interface Wis2StationsQueryParams {
  limit?: number;
  offset?: number;
}

export interface GlobalFlightsQueryParams {
  lamin: number;
  lomin: number;
  lamax: number;
  lomax: number;
}

export interface LiveFlightsQueryParams {
  lat: number;
  lng: number;
  radius?: number;
}

export interface FlightScheduleQueryParams {
  callsign: string;
}

// Layer source configuration
export interface LayerSourceConfig {
  provider: LayerProvider;
  name: string;
  sourceUrlEnvKey: string;
  method: 'GET' | 'POST';
  responseFormat: 'geojson' | 'json' | 'xml' | 'csv' | 'text';
  cacheTTL: number;
  supportsSnapshot: boolean;
  isDynamic: boolean;
}

export const LAYER_CONFIGS: Record<LayerProvider, LayerSourceConfig> = {
  [LayerProvider.VOLCANOES]: {
    provider: LayerProvider.VOLCANOES,
    name: 'Smithsonian Holocene Volcanoes',
    sourceUrlEnvKey: 'VOLCANOES_URL',
    method: 'GET',
    responseFormat: 'geojson',
    cacheTTL: 86400,
    supportsSnapshot: true,
    isDynamic: false,
  },
  [LayerProvider.ACTIVE_VOLCANOES]: {
    provider: LayerProvider.ACTIVE_VOLCANOES,
    name: 'GDACS Active Volcanoes',
    sourceUrlEnvKey: 'ACTIVE_VOLCANOES_URL',
    method: 'GET',
    responseFormat: 'geojson',
    cacheTTL: 86400,
    supportsSnapshot: true,
    isDynamic: true,
  },
  [LayerProvider.WILDFIRES]: {
    provider: LayerProvider.WILDFIRES,
    name: 'NASA FIRMS Wildfires',
    sourceUrlEnvKey: 'WILDFIRES_URL',
    method: 'GET',
    responseFormat: 'csv',
    cacheTTL: 86400,
    supportsSnapshot: true,
    isDynamic: true,
  },
  [LayerProvider.ACTIVE_STORMS]: {
    provider: LayerProvider.ACTIVE_STORMS,
    name: 'ArcGIS Active Hurricanes',
    sourceUrlEnvKey: 'ACTIVE_STORMS_URL',
    method: 'GET',
    responseFormat: 'geojson',
    cacheTTL: 86400,
    supportsSnapshot: true,
    isDynamic: true,
  },
  [LayerProvider.RECENT_STORMS]: {
    provider: LayerProvider.RECENT_STORMS,
    name: 'ArcGIS Recent Hurricanes',
    sourceUrlEnvKey: 'RECENT_STORMS_URL',
    method: 'GET',
    responseFormat: 'geojson',
    cacheTTL: 86400,
    supportsSnapshot: true,
    isDynamic: false,
  },
  [LayerProvider.EARTHQUAKES]: {
    provider: LayerProvider.EARTHQUAKES,
    name: 'USGS Earthquakes',
    sourceUrlEnvKey: 'EARTHQUAKES_URL',
    method: 'GET',
    responseFormat: 'geojson',
    cacheTTL: 86400,
    supportsSnapshot: true,
    isDynamic: true,
  },
  [LayerProvider.BUOYS_RECENT]: {
    provider: LayerProvider.BUOYS_RECENT,
    name: 'NOAA Buoy Stations',
    sourceUrlEnvKey: 'BUOYS_RECENT_URL',
    method: 'GET',
    responseFormat: 'xml',
    cacheTTL: 86400,
    supportsSnapshot: true,
    isDynamic: false,
  },
  [LayerProvider.BUOYS_LATEST]: {
    provider: LayerProvider.BUOYS_LATEST,
    name: 'NOAA Latest Buoy Observations',
    sourceUrlEnvKey: 'BUOYS_LATEST_URL',
    method: 'GET',
    responseFormat: 'text',
    cacheTTL: 86400,
    supportsSnapshot: true,
    isDynamic: true,
  },
  [LayerProvider.NWS_WEATHER_STATIONS]: {
    provider: LayerProvider.NWS_WEATHER_STATIONS,
    name: 'NWS Weather Stations',
    sourceUrlEnvKey: 'NWS_STATIONS_URL',
    method: 'GET',
    responseFormat: 'geojson',
    cacheTTL: 86400,
    supportsSnapshot: true,
    isDynamic: false,
  },
  [LayerProvider.AZOS_WEATHER_NETWORK]: {
    provider: LayerProvider.AZOS_WEATHER_NETWORK,
    name: 'AZOS Weather Network',
    sourceUrlEnvKey: 'AZOS_NETWORK_URL',
    method: 'GET',
    responseFormat: 'geojson',
    cacheTTL: 86400,
    supportsSnapshot: true,
    isDynamic: false,
  },
  [LayerProvider.WIS2_STATIONS]: {
    provider: LayerProvider.WIS2_STATIONS,
    name: 'WIS2 Weather Stations',
    sourceUrlEnvKey: 'WIS2_STATIONS_URL',
    method: 'GET',
    responseFormat: 'json',
    cacheTTL: 86400,
    supportsSnapshot: true,
    isDynamic: true,
  },
  [LayerProvider.GLOBAL_FLIGHTS]: {
    provider: LayerProvider.GLOBAL_FLIGHTS,
    name: 'OpenSky Global Flights',
    sourceUrlEnvKey: 'OPENSKY_NETWORK_URL',
    method: 'GET',
    responseFormat: 'json',
    cacheTTL: 300,
    supportsSnapshot: false, // Too much data
    isDynamic: true,
  },
  [LayerProvider.LIVE_FLIGHTS]: {
    provider: LayerProvider.LIVE_FLIGHTS,
    name: 'Airplanes Live',
    sourceUrlEnvKey: 'AIRPLANES_LIVE_URL',
    method: 'GET',
    responseFormat: 'json',
    cacheTTL: 60,
    supportsSnapshot: false,
    isDynamic: true,
  },
  [LayerProvider.FLIGHT_SCHEDULE]: {
    provider: LayerProvider.FLIGHT_SCHEDULE,
    name: 'AeroDataBox Flight Schedule',
    sourceUrlEnvKey: 'AERODATABOX_API_URL',
    method: 'GET',
    responseFormat: 'json',
    cacheTTL: 300,
    supportsSnapshot: false,
    isDynamic: true,
  },
};

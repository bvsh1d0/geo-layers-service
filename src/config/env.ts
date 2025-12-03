import { z } from 'zod';

export const coerceBoolean = z
  .enum(['0', '1', 'true', 'false'])
  .catch('false')
  .transform((value) => value === 'true' || value === '1');

export const envSchema = z.object({
  // Application
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z
    .enum(['development', 'staging', 'production'])
    .default('development'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  // Database (PostgreSQL + PostGIS)
  DATABASE_URL: z.string().url().optional(),
  DB_HOST: z.string().min(1).default('localhost'),
  DB_PORT: z.coerce.number().default(5432),
  DB_USERNAME: z.string().min(1).default('postgres'),
  DB_PASSWORD: z.string().min(1).default('postgres'),
  DB_NAME: z.string().min(1).default('geo_layers'),
  DB_SSL: coerceBoolean.default(false),

  // Redis Cache
  REDIS_URL: z.string().url().optional(),
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().default(6379),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_TLS: coerceBoolean.default(false),
  CACHE_TTL: z.coerce.number().default(3600),
  CACHE_PREFIX: z.string().default('geo-layers'),

  // API Keys
  API_KEY_SALT: z.string().min(16).default('change-me-in-production'),

  // External Data Sources - Volcanoes
  VOLCANOES_URL: z
    .string()
    .url()
    .default(
      'https://webservices.volcano.si.edu/geoserver/GVP-VOTW/wfs?service=WFS&version=1.0.0&request=GetFeature&typeName=GVP-VOTW:Smithsonian_VOTW_Holocene_Volcanoes&outputFormat=application/json',
    ),
  ACTIVE_VOLCANOES_URL: z
    .string()
    .url()
    .default('https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH'),

  // Wildfires - NASA FIRMS (format: baseUrl/{days})
  WILDFIRES_URL: z
    .string()
    .url()
    .default(
      'https://firms.modaps.eosdis.nasa.gov/api/country/csv/YOUR_MAP_KEY/VIIRS_SNPP_NRT/world',
    ),

  // Storms - ArcGIS
  ACTIVE_STORMS_URL: z
    .string()
    .url()
    .default(
      'https://services9.arcgis.com/RHVPKKiFTONKtxq3/ArcGIS/rest/services/Active_Hurricanes_v1/FeatureServer',
    ),
  RECENT_STORMS_URL: z
    .string()
    .url()
    .default(
      'https://services9.arcgis.com/RHVPKKiFTONKtxq3/ArcGIS/rest/services/Recent_Hurricanes_v1/FeatureServer',
    ),

  // Earthquakes - USGS
  EARTHQUAKES_URL: z
    .string()
    .url()
    .default('https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson'),

  // Buoys - NOAA
  BUOYS_RECENT_URL: z
    .string()
    .url()
    .default('https://www.ndbc.noaa.gov/activestations.xml'),
  BUOYS_LATEST_URL: z
    .string()
    .url()
    .default('https://www.ndbc.noaa.gov/data/latest_obs/latest_obs.txt'),

  // Weather Stations
  NWS_STATIONS_URL: z
    .string()
    .url()
    .default('https://api.weather.gov/stations?limit=500'),
  AZOS_NETWORK_URL: z
    .string()
    .url()
    .default(
      'https://mesonet.agron.iastate.edu/geojson/network.py?network=AZOS&only_online=1',
    ),

  // Flights
  OPENSKY_NETWORK_URL: z
    .string()
    .url()
    .default('https://opensky-network.org/api/states/all'),
  AIRPLANES_LIVE_URL: z
    .string()
    .url()
    .default('https://api.airplanes.live/v2/point'),
  AERODATABOX_API_URL: z
    .string()
    .url()
    .default('https://aerodatabox.p.rapidapi.com'),
  AERODATABOX_API_KEY: z.string().optional(),

  // Streams - AIS Ships
  AIS_STREAM_API_KEY: z.string().optional(),

  // Imagery - Mapillary
  MAPILLARY_ACCESS_TOKEN: z.string().optional(),

  // Earth Engine
  GEE_ENABLED: coerceBoolean.default(false),
  GEE_SERVICE_EMAIL: z.string().email().optional(),
  GEE_PRIVATE_KEY: z.string().optional(),

  // PMTiles
  PMTILES_OUTPUT_DIR: z.string().default('/tmp/pmtiles'),

  // Scheduler
  SCHEDULER_ENABLED: coerceBoolean.default(true),

  // Data Retention
  SNAPSHOT_RETENTION_DAYS: z.coerce.number().default(90),
});

export type Env = z.infer<typeof envSchema>;

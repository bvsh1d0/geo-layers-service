import { LayerProvider } from '../types/layer-types';

export const ONE_MINUTE = 60;
export const FIVE_MINUTES = 300;
export const ONE_HOUR = 3600;
export const ONE_DAY = 86400;

export const CACHE_TTL: Record<LayerProvider, number> = {
  [LayerProvider.VOLCANOES]: ONE_DAY,
  [LayerProvider.ACTIVE_VOLCANOES]: ONE_DAY,
  [LayerProvider.WILDFIRES]: ONE_DAY,
  [LayerProvider.ACTIVE_STORMS]: ONE_DAY,
  [LayerProvider.RECENT_STORMS]: ONE_DAY,
  [LayerProvider.EARTHQUAKES]: ONE_DAY,
  [LayerProvider.BUOYS_RECENT]: ONE_DAY,
  [LayerProvider.BUOYS_LATEST]: ONE_DAY,
  [LayerProvider.NWS_WEATHER_STATIONS]: ONE_DAY,
  [LayerProvider.AZOS_WEATHER_NETWORK]: ONE_DAY,
  [LayerProvider.WIS2_STATIONS]: ONE_DAY,
  [LayerProvider.GLOBAL_FLIGHTS]: FIVE_MINUTES,
  [LayerProvider.LIVE_FLIGHTS]: ONE_MINUTE,
  [LayerProvider.FLIGHT_SCHEDULE]: FIVE_MINUTES,
};

export const CACHE_KEYS = {
  liveLayer: (provider: LayerProvider, paramsHash?: string) =>
    `geo:live:${provider}${paramsHash ? `:${paramsHash}` : ''}`,
  latestSnapshot: (provider: LayerProvider) => `geo:snapshot:latest:${provider}`,
  snapshotById: (id: string) => `geo:snapshot:${id}`,
  dailySummary: (provider: LayerProvider, date: string) => `geo:summary:${provider}:${date}`,
};

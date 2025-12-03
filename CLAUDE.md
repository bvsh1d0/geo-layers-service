# Geo Layers Service

A standalone NestJS microservice that aggregates geospatial data from 14 external sources and provides a unified REST API.

## Quick Start

```bash
pnpm install
docker compose up -d postgres redis
pnpm migration:run
pnpm start:dev
```

## Architecture

```
src/
├── common/           # Shared types, guards, decorators, filters
├── config/           # Environment configuration (Zod validation)
├── database/         # TypeORM data source and migrations
├── infra/            # Infrastructure modules (cache, database, http)
└── modules/
    ├── auth/         # API key authentication
    ├── health/       # Health check endpoints
    ├── layers/       # Layer providers and controller (main API)
    ├── scheduler/    # Daily snapshot tasks
    └── snapshots/    # Data persistence entities and services
```

## Key Commands

```bash
pnpm build              # Build the project
pnpm start:dev          # Start in development mode
pnpm start:prod         # Start in production mode
pnpm migration:run      # Run database migrations
pnpm migration:generate # Generate new migration
pnpm lint               # Run ESLint
pnpm test               # Run tests
```

## Environment Variables

Key environment variables (see `.env.example` for full list):

- `DATABASE_URL` - PostgreSQL connection string
- `REDIS_URL` - Redis connection string
- `API_KEY_SALT` - Salt for API key hashing
- `WILDFIRES_URL` - NASA FIRMS API URL (requires API key)

## Layer Providers

All providers extend `BaseLayerProvider` which handles caching automatically.

| Provider | Endpoint | Source | Cache TTL |
|----------|----------|--------|-----------|
| Volcanoes | `/layers/volcanoes` | Smithsonian | 24h |
| Active Volcanoes | `/layers/active-volcanoes` | GDACS | 24h |
| Wildfires | `/layers/wildfires` | NASA FIRMS | 24h |
| Active Storms | `/layers/storms/active` | ArcGIS | 24h |
| Recent Storms | `/layers/storms/recent` | ArcGIS | 24h |
| Earthquakes | `/layers/earthquakes` | USGS | 24h |
| Buoys Recent | `/layers/buoys/recent` | NOAA | 24h |
| Buoys Latest | `/layers/buoys/latest` | NOAA | 24h |
| NWS Stations | `/layers/weather/nws-stations` | NWS | 24h |
| AZOS Network | `/layers/weather/azos-network` | IEM | 24h |
| WIS2 Stations | `/layers/stations/wis2` | WMO | 24h |
| Global Flights | `/layers/flights/global` | OpenSky | 5m |
| Live Flights | `/layers/flights/live` | Airplanes.live | 1m |
| Flight Schedule | `/layers/flights/schedule` | AeroDataBox | 5m |

## Adding a New Provider

1. Create provider file in `src/modules/layers/providers/`:
```typescript
@Injectable()
export class MyProvider extends BaseLayerProvider {
  constructor(
    httpService: HttpService,
    configService: ConfigService<Env, true>,
    cacheService: CacheService,
  ) {
    super(httpService, configService, cacheService, LayerProvider.MY_LAYER);
  }

  protected async fetchData(): Promise<GeoJSONFeatureCollection> {
    // Fetch and transform data
  }
}
```

2. Add to `LayerProvider` enum in `src/common/types/layer-types.ts`
3. Add cache TTL in `src/common/constants/cache-ttl.constants.ts`
4. Export from `src/modules/layers/providers/index.ts`
5. Register in `src/modules/layers/layers.module.ts`
6. Add endpoint in `src/modules/layers/layers.controller.ts`

## Database

Uses PostgreSQL with PostGIS extension for geospatial queries.

Entities:
- `ExternalLayerSource` - Layer metadata and configuration
- `RawSnapshot` - Full GeoJSON snapshots (daily)
- `GeoFeature` - Deduplicated features with PostGIS geometry
- `DailyAggregate` - Daily statistics per layer

## Deployment

Deployed on Railway with:
- PostgreSQL (PostGIS enabled)
- Redis

```bash
railway up
```

## API Documentation

Swagger UI available at `/api/v1/docs` when running.

# Geo Layers Service

A standalone NestJS microservice that aggregates geospatial data from multiple external sources, organized by data type.

## Quick Start

```bash
pnpm install
docker compose up -d postgres redis
pnpm migration:run
pnpm start:dev
```

## Architecture

Data is organized by **type/format**, not by domain:

```
src/modules/
├── geojson/          # Point/polygon data as GeoJSON (14 providers)
│   ├── providers/    # volcanoes, earthquakes, storms, flights, stations...
│   ├── dto/
│   └── geojson.controller.ts
│
├── raster/           # WMS satellite imagery
│   ├── providers/    # eumetsat-mumi, eumetsat-mtg, noaa-nesdis
│   └── raster.controller.ts
│
├── streams/          # WebSocket real-time feeds
│   └── gateways/     # ais-ships (AISStream.io)
│
├── timeseries/       # Forecasts & historical data
│   ├── providers/    # open-meteo-archive, open-meteo-marine
│   └── timeseries.controller.ts
│
├── imagery/          # Street-level imagery
│   ├── providers/    # mapillary
│   └── imagery.controller.ts
│
├── auth/             # API key authentication
├── health/           # Health check endpoints
├── scheduler/        # Daily snapshot tasks
└── snapshots/        # Data persistence
```

## Key Commands

```bash
pnpm build              # Build the project
pnpm start:dev          # Start in development mode
pnpm start:prod         # Start in production mode
pnpm migration:run      # Run database migrations
pnpm lint               # Run ESLint
pnpm test               # Run tests
```

## API Endpoints

### GeoJSON (`/geojson`)

| Endpoint | Source | Description |
|----------|--------|-------------|
| `/geojson/volcanoes` | Smithsonian | Holocene volcanoes |
| `/geojson/volcanoes/active` | GDACS | Active volcanic events |
| `/geojson/earthquakes` | USGS | Earthquakes by time/magnitude |
| `/geojson/wildfires` | NASA FIRMS | Active fire detections |
| `/geojson/storms/active` | FEMA/ArcGIS | Active hurricanes |
| `/geojson/storms/recent` | FEMA/ArcGIS | Recent hurricanes |
| `/geojson/buoys/stations` | NOAA | Buoy station locations |
| `/geojson/buoys/observations` | NOAA | Latest buoy readings |
| `/geojson/stations/nws` | NWS | Weather stations |
| `/geojson/stations/azos` | IEM | AZOS network stations |
| `/geojson/stations/wis2` | WMO | WIS2 global stations |
| `/geojson/flights/global` | OpenSky | Global flight positions |
| `/geojson/flights/live` | Airplanes.live | Live flights near point |
| `/geojson/flights/schedule` | AeroDataBox | Flight schedule by callsign |

### Raster (`/raster`)

| Endpoint | Source | Description |
|----------|--------|-------------|
| `/raster/capabilities` | - | List all available layers |
| `/raster/eumetsat/mumi/:layer` | EUMETSAT | Natural color, IR cloud WMS |
| `/raster/eumetsat/mtg/:layer` | EUMETSAT | MTG GeoColor WMS |
| `/raster/noaa/nesdis/:z/:x/:y` | NOAA NESDIS | GeoColor XYZ tiles |

### Timeseries (`/timeseries`)

| Endpoint | Source | Description |
|----------|--------|-------------|
| `/timeseries/variables` | - | Available variables |
| `/timeseries/archive` | Open-Meteo | Historical weather data |
| `/timeseries/marine` | Open-Meteo | Marine weather forecast |

### Imagery (`/imagery`)

| Endpoint | Source | Description |
|----------|--------|-------------|
| `/imagery/mapillary/search` | Mapillary | Search street-level images |
| `/imagery/mapillary/image/:id` | Mapillary | Get image details |
| `/imagery/mapillary/nearby/:lat/:lng` | Mapillary | Images near location |

### WebSocket (`/streams/ais`)

Real-time AIS ship positions via WebSocket (Socket.IO).

```javascript
const socket = io('/streams/ais');
socket.emit('subscribe', { bbox: [-180, -90, 180, 90] });
socket.on('ship', (feature) => console.log(feature));
```

## Environment Variables

```bash
# Core
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
API_KEY_SALT=your-secret-salt

# GeoJSON providers
WILDFIRES_URL=https://firms.modaps.eosdis.nasa.gov/api/...
AERODATABOX_API_KEY=your-key

# Streams
AIS_STREAM_API_KEY=your-aisstream-key

# Imagery
MAPILLARY_ACCESS_TOKEN=your-mapillary-token
```

## Adding New Providers

### GeoJSON Provider

1. Create `src/modules/geojson/providers/my-provider.ts`:
```typescript
@Injectable()
export class MyProvider extends BaseLayerProvider {
  constructor(httpService, configService, cacheService) {
    super(httpService, configService, cacheService, LayerProvider.MY_LAYER);
  }
  protected async fetchData(): Promise<GeoJSONFeatureCollection> {
    // Fetch and transform
  }
}
```

2. Export from `providers/index.ts`
3. Add to `geojson.module.ts`
4. Add endpoint to `geojson.controller.ts`

### Raster Provider

1. Create `src/modules/raster/providers/my-wms.provider.ts` extending `BaseRasterProvider`
2. Implement `getLayerInfo()` returning WMS layer metadata
3. Add to module and controller

### Timeseries Provider

1. Create provider in `src/modules/timeseries/providers/`
2. Handle caching and API calls
3. Add to module and controller

## Deployment

Railway with PostgreSQL (PostGIS) + Redis:

```bash
railway up
```

## API Documentation

Swagger UI: `/api/v1/docs`

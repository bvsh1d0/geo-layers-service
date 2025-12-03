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

Data is organized by **type/format**, not by domain.

### Module Organization

**Naming conventions:**
- `providers/` → External API calls (HTTP to third-party services)
- `services/` → Business logic, database operations, orchestration
- `entities/` → TypeORM entities (database tables)
- `dto/` → Request/response DTOs
- `schedulers/` → Cron/scheduled background tasks
- `gateways/` → WebSocket gateways

### Data Fetching (External APIs)
- `geojson/` → Multiple GeoJSON APIs (14 providers)
- `earthengine/` → Google Earth Engine
- `raster/` → Satellite imagery & radar (EUMETSAT, NOAA NESDIS, NOAA NCEP)
- `timeseries/` → Weather data (OpenMeteo)
- `imagery/` → Street imagery (Mapillary)
- `grib/` → GRIB2 forecasts (NOAA GFS)
- `osm/` → OpenStreetMap data (Overpass API)

### Data Serving (Client APIs)
- `database-geo/` → PostGIS feature queries (static reference data)
- `features/` → Query persisted snapshots (fast, historical)
- `vector-tiles/` → MVT tile generation
- `ogc/` → OGC API compliance facade

### Data Processing
- `tiles/` → PMTiles generation
- `snapshots/` → Raw data persistence & feature extraction

### Infrastructure
- `auth/` → API key authentication
- `health/` → Health checks
- `scheduler/` → Background job orchestration
- `streams/` → WebSocket connections (AIS)

```
src/modules/
├── geojson/          # Point/polygon data as GeoJSON (14 providers)
│   ├── providers/    # volcanoes, earthquakes, storms, flights, stations...
│   ├── dto/
│   └── geojson.controller.ts
│
├── raster/           # WMS satellite imagery & radar
│   ├── providers/    # eumetsat-mumi, eumetsat-mtg, noaa-nesdis, noaa-ncep
│   ├── entities/     # raster-snapshot (for historical archive)
│   ├── services/     # raster-archive
│   └── raster.controller.ts
│
├── grib/             # GRIB2 format data (NOAA GFS)
│   ├── providers/    # gfs-fetcher
│   ├── dto/
│   └── grib.controller.ts
│
├── osm/              # OpenStreetMap data (Overpass API)
│   ├── providers/    # overpass
│   ├── dto/
│   └── osm.controller.ts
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
├── earthengine/      # Google Earth Engine rasters
│   ├── providers/    # sbtn, radd, glad, dist, jaxa-rainfall
│   └── earthengine.controller.ts
│
├── tiles/            # PMTiles generation
│   ├── services/     # pmtiles-generator
│   ├── schedulers/   # tiles-scheduler
│   └── tiles.controller.ts
│
├── database-geo/     # Database-backed geo features
│   ├── entities/     # hydroshed, soil, property, restoration-area
│   ├── services/     # hydrosheds, soils, properties, restoration-areas
│   └── database-geo.controller.ts
│
├── vector-tiles/     # MVT vector tiles
│   └── vector-tiles.controller.ts
│
├── ogc/              # OGC API compliance
│   └── ogc.controller.ts
│
├── features/         # Query persisted snapshots
│   ├── services/     # geo-features-query
│   ├── dto/
│   └── features.controller.ts
│
├── snapshots/        # Data persistence
│   ├── entities/     # raw-snapshot, geo-feature, daily-aggregate
│   └── services/     # snapshot-storage, feature-extraction
│
├── scheduler/        # Background job orchestration
│   └── schedulers/   # daily-snapshot
│
├── auth/             # API key authentication
└── health/           # Health check endpoints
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
| `/raster/noaa/ncep/layers` | NOAA NCEP | List radar layers |
| `/raster/noaa/ncep/:layer` | NOAA NCEP | Weather radar WMS (MRMS) |
| `/raster/history/:provider/:layer` | Database | Historical imagery (date param) |
| `/raster/history/:provider/:layer/dates` | Database | Available archive dates |

**NOAA NCEP Radar Layers:**
- `conus_bref`, `conus_cref` - CONUS base/composite reflectivity
- `alaska_bref`, `alaska_cref` - Alaska radar
- `hawaii_bref`, `hawaii_cref` - Hawaii radar
- `carib_bref`, `carib_cref` - Caribbean radar
- `regions_bref`, `regions_cref` - All regions combined
- `hazards` - Watches, warnings & advisories

### Earth Engine (`/earthengine`)

| Endpoint | Source | Description |
|----------|--------|-------------|
| `/earthengine/sbtn` | GEE | SBTN Natural Lands (20 classes or binary) |
| `/earthengine/radd` | GEE | RADD deforestation alerts |
| `/earthengine/glad` | GEE | GLAD deforestation alerts |
| `/earthengine/dist` | GEE | DIST vegetation disturbance |
| `/earthengine/rainfall/data` | GEE/JAXA | Rainfall statistics for polygon |
| `/earthengine/rainfall/map` | GEE/JAXA | Rainfall map tiles |
| `/earthengine/status` | - | Earth Engine init status |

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

### OSM (`/osm`)

| Endpoint | Source | Description |
|----------|--------|-------------|
| `/osm` | Overpass API | Query OSM features by bbox and layers |
| `/osm/layers` | - | List available OSM layers |

**Query Parameters for `/osm`:**
- `minLat`, `maxLat`, `minLon`, `maxLon` - Bounding box (max 1° x 1°)
- `layers` - Comma-separated OSM tags (amenity, building, highway, etc.)
- `zoom` - Map zoom level (affects cache TTL)
- `timeout` - Overpass API timeout (10-60 seconds)

**Available Layers:**
amenity, building, highway, leisure, natural, waterway, landuse, shop, tourism, historic, power, railway, boundary, man_made, public_transport, place

### Features (`/features`) - Database-Backed

Query persisted snapshots from the database (fast, supports historical queries).

| Endpoint | Source | Description |
|----------|--------|-------------|
| `/features` | - | List available providers |
| `/features/:provider` | PostGIS | Latest features for provider |
| `/features/:provider/info` | PostGIS | Provider metadata and stats |
| `/features/:provider/stats` | PostGIS | Daily aggregated statistics |
| `/features/:provider/:externalId` | PostGIS | Single feature by ID |

**Supported Providers:**
volcanoes, active-volcanoes, earthquakes, wildfires, active-storms, recent-storms, buoys-recent, buoys-latest, nws-weather-stations, azos-weather-network, wis2-stations

**Query Parameters for `/features/:provider`:**
- `date` - Filter by specific date (YYYY-MM-DD)
- `active` - Only active features (default: true)
- `limit` - Max features (default: 1000, max: 10000)
- `offset` - Pagination offset
- `bbox` - Bounding box filter (minLon,minLat,maxLon,maxLat)

**Example:**
```bash
# Fast database query for latest earthquakes
GET /features/earthquakes

# Historical query for specific date
GET /features/earthquakes?date=2024-12-01

# Compare with live API (slower but real-time)
GET /geojson/earthquakes
```

### Tiles (`/tiles`)

| Endpoint | Source | Description |
|----------|--------|-------------|
| `/tiles/status` | - | Tippecanoe status and tile list |
| `/tiles/list` | - | List generated PMTiles |
| `/tiles/:name` | - | Download PMTiles file |
| `/tiles/generate/wildfires` | - | Trigger wildfires PMTiles generation |

### Database Geo (`/database-geo`) - Static Reference Data

| Endpoint | Source | Description |
|----------|--------|-------------|
| `/database-geo/hydrosheds/:id` | PostGIS | Hydroshed details |
| `/database-geo/hydrosheds/:id/geojson` | PostGIS | Hydroshed as GeoJSON |
| `/database-geo/hydrosheds/at-point` | PostGIS | Find hydrosheds by point |
| `/database-geo/soils/:id` | PostGIS | Soil details |
| `/database-geo/soils/:id/geojson` | PostGIS | Soil as GeoJSON |
| `/database-geo/soils/at-point` | PostGIS | Find soils by point |
| `/database-geo/properties` | PostGIS | All properties as GeoJSON FeatureCollection |
| `/database-geo/properties/:id` | PostGIS | Property details by ID or IBI code |
| `/database-geo/properties/:id/geojson` | PostGIS | Property as GeoJSON |
| `/database-geo/properties/at-point` | PostGIS | Find properties by point |
| `/database-geo/restoration-areas` | PostGIS | All restoration areas as GeoJSON |
| `/database-geo/restoration-areas/:id` | PostGIS | Restoration area details |
| `/database-geo/restoration-areas/:id/geojson` | PostGIS | Restoration area as GeoJSON |
| `/database-geo/restoration-areas/at-point` | PostGIS | Find restoration areas by point |

### Vector Tiles (`/vector-tiles`)

| Endpoint | Source | Description |
|----------|--------|-------------|
| `/vector-tiles/layers` | - | List available MVT layers |
| `/vector-tiles/:layer/:z/:x/:y.mvt` | PostGIS | MVT tiles (hydrosheds, soils, properties) |
| `/vector-tiles/:layer/:z/:x/:y.pbf` | PostGIS | PBF tiles (alias) |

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

# Earth Engine
GEE_ENABLED=true
GEE_SERVICE_EMAIL=your-service@project.iam.gserviceaccount.com
GEE_PRIVATE_KEY=-----BEGIN PRIVATE KEY-----...

# PMTiles
PMTILES_OUTPUT_DIR=/tmp/pmtiles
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

### Earth Engine Provider

1. Create `src/modules/earthengine/providers/my-layer.provider.ts`
2. Inject `EarthEngineService` and `CacheService`
3. Use `eeService.getEE()` for Earth Engine API
4. Add to module and controller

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

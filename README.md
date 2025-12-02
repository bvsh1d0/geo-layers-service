# Geo Layers Service

Standalone geospatial data microservice for external layer aggregation and historical storage.

## Overview

This service wraps 14 external geospatial data sources and provides:
- **Live data endpoints** with caching (proxy to external sources)
- **Historical data storage** (daily snapshots in PostgreSQL + PostGIS)
- **Analytics endpoints** (aggregations, trends, summaries)
- **API key authentication** for secure access

## Data Sources

| Source | Provider | Update Frequency | Cache TTL |
|--------|----------|------------------|-----------|
| Volcanoes | Smithsonian Institution | Monthly | 24h |
| Active Volcanoes | GDACS | Daily | 24h |
| Wildfires | NASA FIRMS | Daily | 24h |
| Earthquakes | USGS | Continuous | 24h |
| Active Storms | ArcGIS | Daily | 24h |
| Recent Storms | ArcGIS | Weekly | 24h |
| Buoys Latest | NOAA | Hourly | 24h |
| Buoys Recent | NOAA | Daily | 24h |
| NWS Stations | NOAA | Weekly | 24h |
| AZOS Network | IEM | Weekly | 24h |
| WIS2 Stations | WMO | Daily | 24h |
| Global Flights | OpenSky | Real-time | 5min |
| Live Flights | Airplanes Live | Real-time | 1min |
| Flight Schedule | AeroDataBox | On-demand | 5min |

## Getting Started

### Prerequisites

- Node.js 20+
- pnpm
- PostgreSQL 15+ with PostGIS
- Redis 7+

### Local Development

1. Clone the repository:
```bash
git clone https://github.com/IbiCash/geo-layers-service.git
cd geo-layers-service
```

2. Install dependencies:
```bash
pnpm install
```

3. Copy environment file:
```bash
cp .env.example .env
```

4. Start infrastructure:
```bash
docker-compose up -d postgres redis
```

5. Run migrations:
```bash
pnpm migration:run
```

6. Start development server:
```bash
pnpm start:dev
```

### Docker Development

```bash
docker-compose up
```

## API Documentation

Once running, Swagger docs are available at:
```
http://localhost:3000/api/v1/docs
```

## API Endpoints

### Live Data
- `GET /api/v1/layers/volcanoes`
- `GET /api/v1/layers/active-volcanoes`
- `GET /api/v1/layers/wildfires?days=7`
- `GET /api/v1/layers/earthquakes?startTime=...&endTime=...`
- `GET /api/v1/layers/storms/active`
- `GET /api/v1/layers/storms/recent`
- `GET /api/v1/layers/buoys/latest`
- `GET /api/v1/layers/buoys/recent`
- `GET /api/v1/layers/weather/nws-stations`
- `GET /api/v1/layers/weather/azos-network`
- `GET /api/v1/layers/stations/wis2`
- `GET /api/v1/layers/flights/global?bbox=...`
- `GET /api/v1/layers/flights/live?lat=...&lng=...`
- `GET /api/v1/layers/flights/schedule?callsign=...`

### Health
- `GET /api/v1/health`
- `GET /api/v1/health/ready`
- `GET /api/v1/health/live`

## Authentication

All endpoints (except health) require API key authentication:

```bash
curl -H "X-API-Key: gls_frontend_your-api-key" \
  http://localhost:3000/api/v1/layers/volcanoes
```

## Deployment

### Railway

1. Connect repository to Railway
2. Add PostgreSQL (with PostGIS) and Redis services
3. Configure environment variables
4. Deploy

## License

Proprietary - IbiCash

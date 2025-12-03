import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { LAYER_CONFIGS, LayerProvider } from '@/common/types/layer-types';

interface OGCLink {
  rel: string;
  href: string;
  type?: string;
  title?: string;
}

interface OGCLandingPage {
  title: string;
  description: string;
  links: OGCLink[];
}

interface OGCConformance {
  conformsTo: string[];
}

interface OGCExtent {
  spatial?: { bbox: number[][]; crs?: string };
  temporal?: { interval: (string | null)[][]; trs?: string };
}

interface OGCCollection {
  id: string;
  title: string;
  description?: string;
  extent?: OGCExtent;
  itemType?: string;
  links: OGCLink[];
}

interface OGCCollections {
  collections: OGCCollection[];
  links: OGCLink[];
}

@ApiTags('OGC API')
@Controller()
export class OgcController {
  /**
   * OGC API - Landing Page
   */
  @Get()
  @ApiOperation({ summary: 'Landing page with API links' })
  getLandingPage(): OGCLandingPage {
    return {
      title: 'Geo Layers Service',
      description:
        'Open geospatial data aggregation service providing GeoJSON, WMS, MVT, and real-time streams from multiple sources.',
      links: [
        {
          rel: 'self',
          href: '/',
          type: 'application/json',
          title: 'This document',
        },
        {
          rel: 'conformance',
          href: '/conformance',
          type: 'application/json',
          title: 'Conformance declaration',
        },
        {
          rel: 'data',
          href: '/collections',
          type: 'application/json',
          title: 'Collections',
        },
        {
          rel: 'service-desc',
          href: '/api/v1/docs',
          type: 'text/html',
          title: 'API documentation',
        },
      ],
    };
  }

  /**
   * OGC API - Conformance Declaration
   */
  @Get('conformance')
  @ApiOperation({ summary: 'OGC API conformance declaration' })
  getConformance(): OGCConformance {
    return {
      conformsTo: [
        'http://www.opengis.net/spec/ogcapi-features-1/1.0/conf/core',
        'http://www.opengis.net/spec/ogcapi-features-1/1.0/conf/geojson',
        'http://www.opengis.net/spec/ogcapi-tiles-1/1.0/conf/core',
        'http://www.opengis.net/spec/ogcapi-common-1/1.0/conf/core',
        'http://www.opengis.net/spec/ogcapi-common-1/1.0/conf/landing-page',
      ],
    };
  }

  /**
   * OGC API - Collections
   */
  @Get('collections')
  @ApiOperation({ summary: 'List all available data collections' })
  getCollections(): OGCCollections {
    const collections: OGCCollection[] = [];

    // GeoJSON layers from LAYER_CONFIGS
    for (const [key, config] of Object.entries(LAYER_CONFIGS)) {
      collections.push({
        id: key,
        title: config.name,
        description: `Source: ${config.sourceUrlEnvKey}`,
        extent: {
          spatial: { bbox: [[-180, -90, 180, 90]], crs: 'EPSG:4326' },
        },
        itemType: 'feature',
        links: [
          {
            rel: 'items',
            href: `/geojson/${key.replace(/_/g, '-')}`,
            type: 'application/geo+json',
            title: `${config.name} data`,
          },
        ],
      });
    }

    // Raster layers
    const rasterCollections: OGCCollection[] = [
      {
        id: 'eumetsat-mumi-natural',
        title: 'EUMETSAT MUMI Natural Color',
        extent: { spatial: { bbox: [[-180, -90, 180, 90]] } },
        itemType: 'map',
        links: [
          {
            rel: 'tiles',
            href: '/raster/eumetsat/mumi/natural_color',
            type: 'image/png',
          },
        ],
      },
      {
        id: 'eumetsat-mumi-ir',
        title: 'EUMETSAT MUMI IR Cloud',
        extent: { spatial: { bbox: [[-180, -90, 180, 90]] } },
        itemType: 'map',
        links: [
          {
            rel: 'tiles',
            href: '/raster/eumetsat/mumi/ir_cloud',
            type: 'image/png',
          },
        ],
      },
      {
        id: 'eumetsat-mtg',
        title: 'EUMETSAT MTG GeoColor',
        extent: { spatial: { bbox: [[-30.7, -80, 73.2, 80]] } },
        itemType: 'map',
        links: [
          {
            rel: 'tiles',
            href: '/raster/eumetsat/mtg/geocolor',
            type: 'image/png',
          },
        ],
      },
      {
        id: 'noaa-nesdis',
        title: 'NOAA NESDIS Merged GeoColor',
        extent: { spatial: { bbox: [[-180, -60, -26.4, 80]] } },
        itemType: 'map',
        links: [
          {
            rel: 'tiles',
            href: '/raster/noaa/nesdis/{z}/{x}/{y}',
            type: 'image/png',
          },
        ],
      },
    ];

    // Earth Engine layers
    const earthEngineCollections: OGCCollection[] = [
      {
        id: 'sbtn-natural-lands',
        title: 'SBTN Natural Lands',
        description: '20-class land cover classification',
        extent: { spatial: { bbox: [[-180, -90, 180, 90]] } },
        itemType: 'map',
        links: [{ rel: 'tiles', href: '/earthengine/sbtn', type: 'image/png' }],
      },
      {
        id: 'radd-alerts',
        title: 'RADD Deforestation Alerts',
        extent: { spatial: { bbox: [[-180, -30, 180, 30]] } },
        itemType: 'map',
        links: [{ rel: 'tiles', href: '/earthengine/radd', type: 'image/png' }],
      },
      {
        id: 'glad-alerts',
        title: 'GLAD Forest Loss Alerts',
        extent: { spatial: { bbox: [[-180, -30, 180, 30]] } },
        itemType: 'map',
        links: [{ rel: 'tiles', href: '/earthengine/glad', type: 'image/png' }],
      },
      {
        id: 'dist-alerts',
        title: 'DIST Vegetation Disturbance',
        extent: { spatial: { bbox: [[-180, -60, 180, 60]] } },
        itemType: 'map',
        links: [{ rel: 'tiles', href: '/earthengine/dist', type: 'image/png' }],
      },
      {
        id: 'jaxa-rainfall',
        title: 'JAXA GPM Rainfall',
        extent: { spatial: { bbox: [[-180, -60, 180, 60]] } },
        itemType: 'map',
        links: [
          { rel: 'tiles', href: '/earthengine/rainfall/map', type: 'image/png' },
        ],
      },
    ];

    // Vector tile layers
    const vectorTileCollections: OGCCollection[] = [
      {
        id: 'hydrosheds',
        title: 'HydroSHEDS Watershed Boundaries',
        extent: { spatial: { bbox: [[-180, -90, 180, 90]] } },
        itemType: 'feature',
        links: [
          {
            rel: 'tiles',
            href: '/vector-tiles/hydrosheds/{z}/{x}/{y}.mvt',
            type: 'application/vnd.mapbox-vector-tile',
          },
        ],
      },
      {
        id: 'soils',
        title: 'Soil Classification',
        extent: { spatial: { bbox: [[-180, -90, 180, 90]] } },
        itemType: 'feature',
        links: [
          {
            rel: 'tiles',
            href: '/vector-tiles/soils/{z}/{x}/{y}.mvt',
            type: 'application/vnd.mapbox-vector-tile',
          },
        ],
      },
      {
        id: 'properties',
        title: 'Property Boundaries',
        extent: { spatial: { bbox: [[-180, -90, 180, 90]] } },
        itemType: 'feature',
        links: [
          {
            rel: 'tiles',
            href: '/vector-tiles/properties/{z}/{x}/{y}.mvt',
            type: 'application/vnd.mapbox-vector-tile',
          },
        ],
      },
      {
        id: 'restoration-areas',
        title: 'Restoration Areas',
        extent: { spatial: { bbox: [[-180, -90, 180, 90]] } },
        itemType: 'feature',
        links: [
          {
            rel: 'tiles',
            href: '/vector-tiles/restoration_areas/{z}/{x}/{y}.mvt',
            type: 'application/vnd.mapbox-vector-tile',
          },
        ],
      },
    ];

    // Streams
    const streamCollections: OGCCollection[] = [
      {
        id: 'ais-ships',
        title: 'AIS Ship Positions',
        description: 'Real-time ship positions via WebSocket',
        extent: { spatial: { bbox: [[-180, -90, 180, 90]] } },
        itemType: 'feature',
        links: [
          {
            rel: 'stream',
            href: '/streams/ais',
            type: 'application/json',
            title: 'WebSocket stream',
          },
        ],
      },
    ];

    // GRIB2 data collections (NOAA GFS)
    const gribCollections: OGCCollection[] = [
      {
        id: 'gfs-wind-surface',
        title: 'GFS Surface Wind (10m)',
        description: 'NOAA GFS surface wind data (GRIB2)',
        extent: { spatial: { bbox: [[-180, -90, 180, 90]] } },
        itemType: 'map',
        links: [
          { rel: 'data', href: '/grib/gfs/wind/surface', type: 'application/json' },
          { rel: 'tiles', href: '/grib/gfs/wind/surface/image.png', type: 'image/png' },
        ],
      },
      {
        id: 'gfs-wind-500mb',
        title: 'GFS 500mb Wind',
        description: 'NOAA GFS 500mb wind data (GRIB2)',
        extent: { spatial: { bbox: [[-180, -90, 180, 90]] } },
        itemType: 'map',
        links: [
          { rel: 'data', href: '/grib/gfs/wind/500mb', type: 'application/json' },
          { rel: 'tiles', href: '/grib/gfs/wind/500mb/image.png', type: 'image/png' },
        ],
      },
      {
        id: 'gfs-wind-250mb',
        title: 'GFS 250mb Wind (Jet Stream)',
        description: 'NOAA GFS 250mb wind data (GRIB2)',
        extent: { spatial: { bbox: [[-180, -90, 180, 90]] } },
        itemType: 'map',
        links: [
          { rel: 'data', href: '/grib/gfs/wind/250mb', type: 'application/json' },
          { rel: 'tiles', href: '/grib/gfs/wind/250mb/image.png', type: 'image/png' },
        ],
      },
    ];

    return {
      collections: [
        ...collections,
        ...rasterCollections,
        ...earthEngineCollections,
        ...vectorTileCollections,
        ...streamCollections,
        ...gribCollections,
      ],
      links: [
        { rel: 'self', href: '/collections', type: 'application/json' },
      ],
    };
  }

  /**
   * OGC API - Single Collection
   */
  @Get('collections/:collectionId')
  @ApiOperation({ summary: 'Get single collection metadata' })
  getCollection(): OGCCollection {
    // For now, redirect to /collections and let client filter
    // Full implementation would look up specific collection
    return {
      id: 'placeholder',
      title: 'Collection',
      links: [],
    };
  }
}

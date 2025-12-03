import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { OverpassProvider } from './providers';
import { OsmQueryDto, OSM_LAYERS } from './dto';

@ApiTags('OSM')
@Controller('osm')
export class OsmController {
  constructor(private readonly overpassProvider: OverpassProvider) {}

  @Get()
  @ApiOperation({
    summary: 'Query OSM features within a bounding box',
    description:
      'Returns OpenStreetMap features as GeoJSON for the specified bounding box and layers. ' +
      'Maximum bbox size is 1° x 1°. Results are cached based on zoom level.',
  })
  @ApiResponse({
    status: 200,
    description: 'GeoJSON FeatureCollection of OSM features',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid bounding box or layers',
  })
  async getFeatures(@Query() dto: OsmQueryDto) {
    return this.overpassProvider.getFeatures(dto);
  }

  @Get('layers')
  @ApiOperation({
    summary: 'List available OSM layers',
    description: 'Returns the list of OSM tag categories that can be queried',
  })
  @ApiResponse({
    status: 200,
    description: 'List of available layers',
  })
  getLayers() {
    return {
      layers: OSM_LAYERS,
      description: {
        amenity: 'Points of interest (restaurants, hospitals, schools)',
        building: 'Buildings and structures',
        highway: 'Roads, streets, paths',
        leisure: 'Parks, playgrounds, sports facilities',
        natural: 'Natural features (forests, water, mountains)',
        waterway: 'Rivers, streams, canals',
        landuse: 'Land use patterns (residential, commercial)',
        shop: 'Retail and commercial shops',
        tourism: 'Tourist attractions and services',
        historic: 'Historical sites and monuments',
        power: 'Power infrastructure (lines, stations)',
        railway: 'Railway lines and stations',
        boundary: 'Administrative boundaries',
        man_made: 'Man-made structures',
        public_transport: 'Public transportation facilities',
        place: 'Place names and locations',
      },
    };
  }
}

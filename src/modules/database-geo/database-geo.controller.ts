import { Controller, Get, Param, Query, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import {
  HydroshedsService,
  SoilsService,
  PropertiesService,
  RestorationAreasService,
} from './services';
import { PointQueryDto } from './dto';

@ApiTags('Database Geo')
@Controller('database-geo')
export class DatabaseGeoController {
  private readonly logger = new Logger(DatabaseGeoController.name);

  constructor(
    private readonly hydroshedsService: HydroshedsService,
    private readonly soilsService: SoilsService,
    private readonly propertiesService: PropertiesService,
    private readonly restorationAreasService: RestorationAreasService,
  ) {}

  // ============= HYDROSHEDS =============

  @Get('hydrosheds/at-point')
  @ApiOperation({ summary: 'Find hydrosheds containing a point' })
  @ApiResponse({ status: 200, description: 'List of hydrosheds' })
  async findHydroshedsByPoint(@Query() query: PointQueryDto) {
    return this.hydroshedsService.findByPoint(query.lng, query.lat);
  }

  @Get('hydrosheds/:id')
  @ApiOperation({ summary: 'Get hydroshed details by ID' })
  @ApiResponse({ status: 200, description: 'Hydroshed details' })
  @ApiResponse({ status: 404, description: 'Hydroshed not found' })
  async getHydroshedDetails(@Param('id') id: string) {
    return this.hydroshedsService.getDetails(id);
  }

  @Get('hydrosheds/:id/geojson')
  @ApiOperation({ summary: 'Get hydroshed as GeoJSON feature' })
  @ApiResponse({ status: 200, description: 'GeoJSON feature' })
  @ApiResponse({ status: 404, description: 'Hydroshed not found' })
  async getHydroshedGeoJSON(@Param('id') id: string) {
    return this.hydroshedsService.getAsGeoJSON(id);
  }

  // ============= SOILS =============

  @Get('soils/at-point')
  @ApiOperation({ summary: 'Find soils containing a point' })
  @ApiResponse({ status: 200, description: 'List of soils' })
  async findSoilsByPoint(@Query() query: PointQueryDto) {
    return this.soilsService.findByPoint(query.lng, query.lat);
  }

  @Get('soils/:id')
  @ApiOperation({ summary: 'Get soil details by ID' })
  @ApiResponse({ status: 200, description: 'Soil details' })
  @ApiResponse({ status: 404, description: 'Soil not found' })
  async getSoilDetails(@Param('id') id: string) {
    return this.soilsService.getDetails(id);
  }

  @Get('soils/:id/geojson')
  @ApiOperation({ summary: 'Get soil as GeoJSON feature' })
  @ApiResponse({ status: 200, description: 'GeoJSON feature' })
  @ApiResponse({ status: 404, description: 'Soil not found' })
  async getSoilGeoJSON(@Param('id') id: string) {
    return this.soilsService.getAsGeoJSON(id);
  }

  // ============= PROPERTIES =============

  @Get('properties')
  @ApiOperation({ summary: 'Get all properties as GeoJSON FeatureCollection' })
  @ApiQuery({ name: 'limit', required: false, description: 'Max features to return (default 1000)' })
  @ApiResponse({ status: 200, description: 'GeoJSON FeatureCollection' })
  async getAllProperties(@Query('limit') limit?: number) {
    return this.propertiesService.getAllAsGeoJSON(limit || 1000);
  }

  @Get('properties/at-point')
  @ApiOperation({ summary: 'Find properties containing a point' })
  @ApiResponse({ status: 200, description: 'List of properties' })
  async findPropertiesByPoint(@Query() query: PointQueryDto) {
    return this.propertiesService.findByPoint(query.lng, query.lat);
  }

  @Get('properties/:id')
  @ApiOperation({ summary: 'Get property details by ID or IBI code' })
  @ApiResponse({ status: 200, description: 'Property details' })
  @ApiResponse({ status: 404, description: 'Property not found' })
  async getPropertyDetails(@Param('id') id: string) {
    return this.propertiesService.getDetails(id);
  }

  @Get('properties/:id/geojson')
  @ApiOperation({ summary: 'Get property as GeoJSON feature' })
  @ApiResponse({ status: 200, description: 'GeoJSON feature' })
  @ApiResponse({ status: 404, description: 'Property not found' })
  async getPropertyGeoJSON(@Param('id') id: string) {
    return this.propertiesService.getAsGeoJSON(id);
  }

  // ============= RESTORATION AREAS =============

  @Get('restoration-areas')
  @ApiOperation({ summary: 'Get all restoration areas as GeoJSON FeatureCollection' })
  @ApiQuery({ name: 'limit', required: false, description: 'Max features to return (default 1000)' })
  @ApiResponse({ status: 200, description: 'GeoJSON FeatureCollection' })
  async getAllRestorationAreas(@Query('limit') limit?: number) {
    return this.restorationAreasService.getAllAsGeoJSON(limit || 1000);
  }

  @Get('restoration-areas/at-point')
  @ApiOperation({ summary: 'Find restoration areas containing a point' })
  @ApiResponse({ status: 200, description: 'List of restoration areas' })
  async findRestorationAreasByPoint(@Query() query: PointQueryDto) {
    return this.restorationAreasService.findByPoint(query.lng, query.lat);
  }

  @Get('restoration-areas/:id')
  @ApiOperation({ summary: 'Get restoration area details by ID' })
  @ApiResponse({ status: 200, description: 'Restoration area details' })
  @ApiResponse({ status: 404, description: 'Restoration area not found' })
  async getRestorationAreaDetails(@Param('id') id: string) {
    return this.restorationAreasService.getDetails(id);
  }

  @Get('restoration-areas/:id/geojson')
  @ApiOperation({ summary: 'Get restoration area as GeoJSON feature' })
  @ApiResponse({ status: 200, description: 'GeoJSON feature' })
  @ApiResponse({ status: 404, description: 'Restoration area not found' })
  async getRestorationAreaGeoJSON(@Param('id') id: string) {
    return this.restorationAreasService.getAsGeoJSON(id);
  }
}

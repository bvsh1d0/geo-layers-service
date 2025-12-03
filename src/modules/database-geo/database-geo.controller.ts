import { Controller, Get, Param, Query, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { HydroshedsService, SoilsService } from './services';
import { GetDetailsDto, ForestHistoryQueryDto, PointQueryDto } from './dto';

@ApiTags('Database Geo')
@Controller('database-geo')
export class DatabaseGeoController {
  private readonly logger = new Logger(DatabaseGeoController.name);

  constructor(
    private readonly hydroshedsService: HydroshedsService,
    private readonly soilsService: SoilsService,
  ) {}

  // ============= HYDROSHEDS =============

  @Get('hydrosheds/:id')
  @ApiOperation({ summary: 'Get hydroshed details by ID' })
  @ApiResponse({ status: 200, description: 'Hydroshed details' })
  @ApiResponse({ status: 404, description: 'Hydroshed not found' })
  async getHydroshedDetails(
    @Param('id') id: string,
    @Query() query: GetDetailsDto,
  ) {
    return this.hydroshedsService.getDetails(id, query.includeGeometry);
  }

  @Get('hydrosheds/:id/geojson')
  @ApiOperation({ summary: 'Get hydroshed as GeoJSON feature' })
  @ApiResponse({ status: 200, description: 'GeoJSON feature' })
  @ApiResponse({ status: 404, description: 'Hydroshed not found' })
  async getHydroshedGeoJSON(@Param('id') id: string) {
    return this.hydroshedsService.getAsGeoJSON(id);
  }

  @Get('hydrosheds/:id/forest-history')
  @ApiOperation({ summary: 'Get hydroshed forest history' })
  @ApiResponse({ status: 200, description: 'Forest history data' })
  async getHydroshedForestHistory(
    @Param('id') id: string,
    @Query() query: ForestHistoryQueryDto,
  ) {
    return this.hydroshedsService.getForestHistory({
      id,
      startYear: query.startYear,
      endYear: query.endYear,
    });
  }

  @Get('hydrosheds/at-point')
  @ApiOperation({ summary: 'Find hydrosheds containing a point' })
  @ApiResponse({ status: 200, description: 'List of hydrosheds' })
  async findHydroshedsByPoint(@Query() query: PointQueryDto) {
    return this.hydroshedsService.findByPoint(query.lng, query.lat);
  }

  // ============= SOILS =============

  @Get('soils/:id')
  @ApiOperation({ summary: 'Get soil details by ID' })
  @ApiResponse({ status: 200, description: 'Soil details' })
  @ApiResponse({ status: 404, description: 'Soil not found' })
  async getSoilDetails(
    @Param('id') id: string,
    @Query() query: GetDetailsDto,
  ) {
    return this.soilsService.getDetails(id, query.includeGeometry);
  }

  @Get('soils/:id/geojson')
  @ApiOperation({ summary: 'Get soil as GeoJSON feature' })
  @ApiResponse({ status: 200, description: 'GeoJSON feature' })
  @ApiResponse({ status: 404, description: 'Soil not found' })
  async getSoilGeoJSON(@Param('id') id: string) {
    return this.soilsService.getAsGeoJSON(id);
  }

  @Get('soils/:id/forest-history')
  @ApiOperation({ summary: 'Get soil forest history' })
  @ApiResponse({ status: 200, description: 'Forest history data' })
  async getSoilForestHistory(
    @Param('id') id: string,
    @Query() query: ForestHistoryQueryDto,
  ) {
    return this.soilsService.getForestHistory({
      id,
      startYear: query.startYear,
      endYear: query.endYear,
    });
  }

  @Get('soils/at-point')
  @ApiOperation({ summary: 'Find soils containing a point' })
  @ApiResponse({ status: 200, description: 'List of soils' })
  async findSoilsByPoint(@Query() query: PointQueryDto) {
    return this.soilsService.findByPoint(query.lng, query.lat);
  }
}

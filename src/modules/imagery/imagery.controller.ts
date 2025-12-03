import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiParam } from '@nestjs/swagger';
import { SearchImagesDto } from './dto';
import { MapillaryProvider } from './providers/mapillary.provider';

@ApiTags('imagery')
@Controller('imagery')
export class ImageryController {
  constructor(private readonly mapillaryProvider: MapillaryProvider) {}

  // ==================== MAPILLARY ====================

  @Get('mapillary/search')
  @ApiOperation({ summary: 'Search Mapillary street-level images' })
  async searchImages(@Query() dto: SearchImagesDto) {
    const params: Parameters<typeof this.mapillaryProvider.searchImages>[0] = {
      limit: dto.limit,
      radius: dto.radius,
      startDate: dto.startDate,
      endDate: dto.endDate,
    };

    if (dto.bbox) {
      params.bbox = dto.bbox;
    }

    if (dto.lat !== undefined && dto.lng !== undefined) {
      params.closeTo = { lat: dto.lat, lng: dto.lng };
    }

    const result = await this.mapillaryProvider.searchImages(params);

    // Return as GeoJSON FeatureCollection
    return {
      type: 'FeatureCollection',
      features: result.data.map((image) => ({
        type: 'Feature',
        id: image.id,
        geometry: image.geometry,
        properties: {
          captured_at: image.captured_at,
          compass_angle: image.compass_angle,
          sequence_id: image.sequence_id,
          is_pano: image.is_pano,
        },
      })),
    };
  }

  @Get('mapillary/image/:id')
  @ApiOperation({ summary: 'Get Mapillary image details' })
  @ApiParam({ name: 'id', description: 'Mapillary image ID' })
  async getImage(@Param('id') id: string) {
    return this.mapillaryProvider.getImageDetails(id);
  }

  @Get('mapillary/nearby/:lat/:lng')
  @ApiOperation({ summary: 'Get nearby Mapillary images' })
  @ApiParam({ name: 'lat', description: 'Latitude' })
  @ApiParam({ name: 'lng', description: 'Longitude' })
  async getNearbyImages(
    @Param('lat') lat: string,
    @Param('lng') lng: string,
    @Query('radius') radius?: string,
  ) {
    const result = await this.mapillaryProvider.getNearbyImages(
      parseFloat(lat),
      parseFloat(lng),
      radius ? parseInt(radius, 10) : 100,
    );

    return {
      type: 'FeatureCollection',
      features: result.data.map((image) => ({
        type: 'Feature',
        id: image.id,
        geometry: image.geometry,
        properties: {
          captured_at: image.captured_at,
          compass_angle: image.compass_angle,
          sequence_id: image.sequence_id,
          is_pano: image.is_pano,
        },
      })),
    };
  }
}

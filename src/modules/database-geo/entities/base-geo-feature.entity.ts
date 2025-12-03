import { Geometry } from 'geojson';
import {
  Column,
  CreateDateColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export abstract class BaseGeoFeature {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('numeric', { name: 'area_ha' })
  areaHa: number;

  @Column({
    name: 'geometry',
    type: 'geometry',
    spatialFeatureType: 'MultiPolygon',
    srid: 4326,
    select: false,
  })
  geometry: Geometry;

  @CreateDateColumn({
    name: 'created_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt: Date;

  @UpdateDateColumn({
    name: 'updated_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  updatedAt: Date;
}

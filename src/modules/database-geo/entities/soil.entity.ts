import { Geometry } from 'geojson';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('soils')
export class Soil {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('varchar', { name: 'soil_id', unique: true })
  soilId: string;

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

import { Geometry } from 'geojson';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('hydrosheds')
export class Hydroshed {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('text', { name: 'hybas_id', unique: true })
  hybasId: string;

  @Column('numeric', { name: 'sub_area' })
  subArea: number;

  @Column('numeric', { name: 'up_area' })
  upArea: number;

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

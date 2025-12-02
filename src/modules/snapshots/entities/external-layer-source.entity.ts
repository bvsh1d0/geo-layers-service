import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { RawSnapshot } from './raw-snapshot.entity';
import { GeoFeature } from './geo-feature.entity';

export enum GeometryType {
  POINT = 'Point',
  LINE_STRING = 'LineString',
  POLYGON = 'Polygon',
  MULTI_POLYGON = 'MultiPolygon',
}

export enum UpdateFrequency {
  REALTIME = 'realtime',
  HOURLY = 'hourly',
  DAILY = 'daily',
  WEEKLY = 'weekly',
  MONTHLY = 'monthly',
  ON_DEMAND = 'on_demand',
}

@Entity('external_layer_sources')
export class ExternalLayerSource {
  @PrimaryGeneratedColumn('identity', { generatedIdentity: 'ALWAYS' })
  id: number;

  @Column('varchar', { name: 'provider_key', length: 50, unique: true })
  providerKey: string;

  @Column('varchar', { name: 'display_name', length: 100 })
  displayName: string;

  @Column({
    name: 'geometry_type',
    type: 'varchar',
    length: 20,
  })
  geometryType: GeometryType;

  @Column({
    name: 'update_frequency',
    type: 'varchar',
    length: 20,
  })
  updateFrequency: UpdateFrequency;

  @Column('boolean', { name: 'is_dynamic', default: true })
  isDynamic: boolean;

  @Column('varchar', { name: 'feature_id_field', length: 100, nullable: true })
  featureIdField: string | null;

  @Column('integer', { name: 'data_retention_days', nullable: true })
  dataRetentionDays: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => RawSnapshot, (snapshot) => snapshot.source)
  snapshots: RawSnapshot[];

  @OneToMany(() => GeoFeature, (feature) => feature.source)
  features: GeoFeature[];
}

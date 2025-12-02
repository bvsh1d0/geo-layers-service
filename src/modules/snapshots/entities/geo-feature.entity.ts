import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ExternalLayerSource } from './external-layer-source.entity';
import { Geometry } from 'geojson';

@Entity('geo_features')
@Index('idx_geo_features_external_id', ['sourceId', 'externalId'])
@Index('idx_geo_features_active', ['sourceId', 'isActive'])
@Index('idx_geo_features_last_seen', ['lastSeenAt'])
export class GeoFeature {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('smallint', { name: 'source_id' })
  sourceId: number;

  @Column('varchar', { name: 'external_id', length: 255, nullable: true })
  externalId: string | null;

  @Column({
    name: 'geometry',
    type: 'geometry',
    spatialFeatureType: 'Geometry',
    srid: 4326,
  })
  @Index({ spatial: true })
  geometry: Geometry;

  @Column('jsonb')
  properties: object;

  @Column('bytea', { name: 'properties_hash' })
  propertiesHash: Buffer;

  @CreateDateColumn({ name: 'first_seen_at', type: 'timestamptz' })
  firstSeenAt: Date;

  @Column('timestamptz', { name: 'last_seen_at', default: () => 'NOW()' })
  lastSeenAt: Date;

  @UpdateDateColumn({ name: 'last_updated_at', type: 'timestamptz' })
  lastUpdatedAt: Date;

  @Column('integer', { default: 1 })
  version: number;

  @Column('boolean', { name: 'is_active', default: true })
  isActive: boolean;

  @ManyToOne(() => ExternalLayerSource, (source) => source.features)
  @JoinColumn({ name: 'source_id' })
  source: ExternalLayerSource;
}

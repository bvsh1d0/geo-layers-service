import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { ExternalLayerSource } from './external-layer-source.entity';
import { Geometry } from 'geojson';

@Entity('daily_aggregates')
@Unique(['sourceId', 'aggregateDate'])
@Index('idx_daily_aggregates_source_date', ['sourceId', 'aggregateDate'])
export class DailyAggregate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('smallint', { name: 'source_id' })
  sourceId: number;

  @Column('date', { name: 'aggregate_date' })
  aggregateDate: Date;

  @Column('integer', { name: 'feature_count', default: 0 })
  featureCount: number;

  @Column('integer', { name: 'new_features', default: 0 })
  newFeatures: number;

  @Column('integer', { name: 'updated_features', default: 0 })
  updatedFeatures: number;

  @Column('integer', { name: 'removed_features', default: 0 })
  removedFeatures: number;

  @Column({
    name: 'bbox',
    type: 'geometry',
    spatialFeatureType: 'Polygon',
    srid: 4326,
    nullable: true,
  })
  bbox: Geometry | null;

  @Column({
    name: 'centroid',
    type: 'geometry',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
  })
  centroid: Geometry | null;

  @Column('jsonb', { nullable: true })
  statistics: object | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => ExternalLayerSource)
  @JoinColumn({ name: 'source_id' })
  source: ExternalLayerSource;
}

import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ExternalLayerSource } from './external-layer-source.entity';

@Entity('raw_snapshots')
@Index('idx_raw_snapshots_source_date', ['sourceId', 'snapshotDate'])
@Index('idx_raw_snapshots_date', ['snapshotDate'])
export class RawSnapshot {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('smallint', { name: 'source_id' })
  sourceId: number;

  @Column('date', { name: 'snapshot_date' })
  snapshotDate: Date;

  @Column('timestamptz', { name: 'snapshot_time', default: () => 'NOW()' })
  snapshotTime: Date;

  @Column('integer', { name: 'feature_count', default: 0 })
  featureCount: number;

  @Column('jsonb', { name: 'raw_data' })
  rawData: object;

  @Column('bytea', { name: 'data_hash' })
  dataHash: Buffer;

  @Column('integer', { name: 'file_size_bytes' })
  fileSizeBytes: number;

  @Column('integer', { name: 'fetch_duration_ms', nullable: true })
  fetchDurationMs: number | null;

  @Column('boolean', { name: 'is_compressed', default: false })
  isCompressed: boolean;

  @Column('numeric', { name: 'compression_ratio', precision: 5, scale: 2, nullable: true })
  compressionRatio: number | null;

  @Column('jsonb', { nullable: true })
  metadata: object | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => ExternalLayerSource, (source) => source.snapshots)
  @JoinColumn({ name: 'source_id' })
  source: ExternalLayerSource;
}

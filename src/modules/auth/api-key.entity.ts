import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum ClientType {
  FRONTEND = 'frontend',
  BACKEND = 'backend',
  ADMIN = 'admin',
}

@Entity('api_keys')
@Index('idx_api_keys_hash', ['keyHash'])
@Index('idx_api_keys_active', ['isActive'])
export class ApiKey {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('varchar', { name: 'key_hash', length: 64, unique: true })
  keyHash: string;

  @Column('varchar', { length: 8 })
  prefix: string;

  @Column('varchar', { length: 255 })
  name: string;

  @Column('text', { nullable: true })
  description: string | null;

  @Column({
    name: 'client_type',
    type: 'varchar',
    length: 20,
  })
  clientType: ClientType;

  @Column('text', { array: true, nullable: true })
  permissions: string[] | null;

  @Column('integer', { name: 'rate_limit_per_minute', default: 60 })
  rateLimitPerMinute: number;

  @Column('integer', { name: 'rate_limit_per_day', default: 10000 })
  rateLimitPerDay: number;

  @Column('text', { name: 'allowed_origins', array: true, nullable: true })
  allowedOrigins: string[] | null;

  @Column('text', { name: 'allowed_ips', array: true, nullable: true })
  allowedIps: string[] | null;

  @Column('timestamptz', { name: 'last_used_at', nullable: true })
  lastUsedAt: Date | null;

  @Column('bigint', { name: 'request_count', default: 0 })
  requestCount: number;

  @Column('boolean', { name: 'is_active', default: true })
  isActive: boolean;

  @Column('timestamptz', { name: 'expires_at', nullable: true })
  expiresAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

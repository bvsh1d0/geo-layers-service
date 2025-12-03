import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { MonitoredLocation } from './monitored-location.entity';

@Entity('weather_cache')
@Index(['locationId', 'date'])
@Index(['date'])
export class WeatherCache {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'location_id', type: 'uuid' })
  locationId: string;

  @Column({ type: 'date' })
  date: Date;

  @Column({ name: 'hourly_data', type: 'jsonb', nullable: true })
  hourlyData: Record<string, any> | null;

  @Column({ name: 'daily_data', type: 'jsonb', nullable: true })
  dailyData: Record<string, any> | null;

  @Column({ name: 'data_hash', type: 'varchar', length: 64, nullable: true })
  dataHash: string | null;

  @Column({ name: 'fetched_at', type: 'timestamptz' })
  fetchedAt: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => MonitoredLocation, (location) => location.weatherCache, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'location_id' })
  location: MonitoredLocation;
}

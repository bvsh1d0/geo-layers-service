import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseForestHistory } from './base-forest-history.entity';
import { Soil } from './soil.entity';

@Entity('soil_forest_history')
export class SoilForestHistory extends BaseForestHistory {
  @Column('uuid', { name: 'soil_id' })
  soilId: string;

  @ManyToOne(() => Soil, (soil) => soil.forestHistory)
  @JoinColumn({ name: 'soil_id' })
  soil: Soil;
}

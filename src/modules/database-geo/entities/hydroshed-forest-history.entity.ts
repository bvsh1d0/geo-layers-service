import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseForestHistory } from './base-forest-history.entity';
import { Hydroshed } from './hydroshed.entity';

@Entity('hydroshed_forest_history')
export class HydroshedForestHistory extends BaseForestHistory {
  @Column('uuid', { name: 'hydroshed_id' })
  hydroshedId: string;

  @ManyToOne(() => Hydroshed, (hydroshed) => hydroshed.forestHistory)
  @JoinColumn({ name: 'hydroshed_id' })
  hydroshed: Hydroshed;
}

import { Column, Entity, OneToMany } from 'typeorm';
import { BaseGeoFeature } from './base-geo-feature.entity';
import { SoilForestHistory } from './soil-forest-history.entity';

@Entity('soils')
export class Soil extends BaseGeoFeature {
  @Column('varchar', { name: 'soil_id', unique: true })
  soilId: string;

  @OneToMany(() => SoilForestHistory, (forestHistory) => forestHistory.soil)
  forestHistory: SoilForestHistory[];
}

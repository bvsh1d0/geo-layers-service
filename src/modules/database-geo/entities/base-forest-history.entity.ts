import {
  Column,
  CreateDateColumn,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export abstract class BaseForestHistory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('int', { name: 'year' })
  year: number;

  @Column('numeric', { name: 'forest_area_ha' })
  forestAreaHa: number;

  @Column('numeric', { name: 'forest_percent', nullable: true })
  forestPercent: number | null;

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

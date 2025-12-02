import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { createHash } from 'crypto';
import { RawSnapshot } from '../entities/raw-snapshot.entity';
import { ExternalLayerSource } from '../entities/external-layer-source.entity';
import { LayerProvider, LayerResponse } from '@/common/types/layer-types';

@Injectable()
export class SnapshotStorageService {
  private readonly logger = new Logger(SnapshotStorageService.name);

  constructor(
    @InjectRepository(RawSnapshot)
    private readonly snapshotRepository: Repository<RawSnapshot>,
    @InjectRepository(ExternalLayerSource)
    private readonly sourceRepository: Repository<ExternalLayerSource>,
  ) {}

  async storeSnapshot(
    provider: LayerProvider,
    response: LayerResponse,
  ): Promise<RawSnapshot> {
    const source = await this.sourceRepository.findOne({
      where: { providerKey: provider },
    });

    if (!source) {
      throw new Error(`Unknown layer provider: ${provider}`);
    }

    const rawData = response.data;
    const dataString = JSON.stringify(rawData);
    const dataHash = createHash('sha256').update(dataString).digest();
    const fileSizeBytes = Buffer.byteLength(dataString, 'utf8');

    const snapshot = this.snapshotRepository.create({
      sourceId: source.id,
      snapshotDate: new Date(),
      snapshotTime: response.timestamp,
      featureCount: response.count || 0,
      rawData,
      dataHash,
      fileSizeBytes,
      metadata: response.metadata,
    });

    const saved = await this.snapshotRepository.save(snapshot);
    this.logger.log(`Stored snapshot for ${provider}: ${saved.id}, ${response.count} features`);

    return saved;
  }

  async getLatestSnapshot(provider: LayerProvider): Promise<RawSnapshot | null> {
    const source = await this.sourceRepository.findOne({
      where: { providerKey: provider },
    });

    if (!source) return null;

    return this.snapshotRepository.findOne({
      where: { sourceId: source.id },
      order: { snapshotTime: 'DESC' },
    });
  }

  async getSnapshotsByDateRange(
    provider: LayerProvider,
    startDate: Date,
    endDate: Date,
  ): Promise<RawSnapshot[]> {
    const source = await this.sourceRepository.findOne({
      where: { providerKey: provider },
    });

    if (!source) return [];

    return this.snapshotRepository
      .createQueryBuilder('snapshot')
      .where('snapshot.source_id = :sourceId', { sourceId: source.id })
      .andWhere('snapshot.snapshot_date >= :startDate', { startDate })
      .andWhere('snapshot.snapshot_date <= :endDate', { endDate })
      .orderBy('snapshot.snapshot_time', 'DESC')
      .getMany();
  }
}

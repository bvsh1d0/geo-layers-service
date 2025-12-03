import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs/promises';
import * as path from 'path';
import { Env } from '@/config/env';

const execAsync = promisify(exec);

export interface PmtilesGenerateParams {
  inputGeoJson: object;
  outputName: string;
  layerName: string;
  minZoom?: number;
  maxZoom?: number;
  dropRate?: number;
  clusterDistance?: number;
}

export interface PmtilesResult {
  filePath: string;
  fileSize: number;
  layerName: string;
  generatedAt: Date;
}

@Injectable()
export class PmtilesGeneratorService {
  private readonly logger = new Logger(PmtilesGeneratorService.name);
  private readonly outputDir: string;

  constructor(private readonly configService: ConfigService<Env, true>) {
    this.outputDir = this.configService.get('PMTILES_OUTPUT_DIR', {
      infer: true,
    }) || '/tmp/pmtiles';
  }

  /**
   * Generate PMTiles from GeoJSON data using tippecanoe
   */
  async generate(params: PmtilesGenerateParams): Promise<PmtilesResult> {
    const {
      inputGeoJson,
      outputName,
      layerName,
      minZoom = 0,
      maxZoom = 14,
      dropRate = 2.5,
      clusterDistance = 50,
    } = params;

    // Ensure output directory exists
    await fs.mkdir(this.outputDir, { recursive: true });

    const inputPath = path.join(this.outputDir, `${outputName}.geojson`);
    const outputPath = path.join(this.outputDir, `${outputName}.pmtiles`);

    try {
      // Write GeoJSON to temp file
      await fs.writeFile(inputPath, JSON.stringify(inputGeoJson));

      // Build tippecanoe command
      const cmd = [
        'tippecanoe',
        `-o "${outputPath}"`,
        `-l "${layerName}"`,
        `-z${maxZoom}`,
        `-Z${minZoom}`,
        `--drop-rate=${dropRate}`,
        `--cluster-distance=${clusterDistance}`,
        '--force',
        '--no-tile-size-limit',
        `"${inputPath}"`,
      ].join(' ');

      this.logger.log(`Generating PMTiles: ${cmd}`);

      const { stdout, stderr } = await execAsync(cmd, {
        timeout: 300000, // 5 minutes
      });

      if (stderr) {
        this.logger.debug(`tippecanoe stderr: ${stderr}`);
      }

      // Get file stats
      const stats = await fs.stat(outputPath);

      // Clean up input file
      await fs.unlink(inputPath).catch(() => {});

      return {
        filePath: outputPath,
        fileSize: stats.size,
        layerName,
        generatedAt: new Date(),
      };
    } catch (error) {
      this.logger.error(`Failed to generate PMTiles: ${error}`);
      // Clean up temp files
      await fs.unlink(inputPath).catch(() => {});
      await fs.unlink(outputPath).catch(() => {});
      throw error;
    }
  }

  /**
   * Check if tippecanoe is installed
   */
  async checkTippecanoe(): Promise<boolean> {
    try {
      await execAsync('tippecanoe --version');
      return true;
    } catch {
      return false;
    }
  }

  /**
   * List all generated PMTiles files
   */
  async listTiles(): Promise<{ name: string; size: number; modifiedAt: Date }[]> {
    try {
      const files = await fs.readdir(this.outputDir);
      const pmtilesFiles = files.filter((f) => f.endsWith('.pmtiles'));

      return Promise.all(
        pmtilesFiles.map(async (file) => {
          const stats = await fs.stat(path.join(this.outputDir, file));
          return {
            name: file,
            size: stats.size,
            modifiedAt: stats.mtime,
          };
        }),
      );
    } catch {
      return [];
    }
  }

  /**
   * Get PMTiles file as buffer for serving
   */
  async getTileFile(name: string): Promise<Buffer | null> {
    const filePath = path.join(this.outputDir, name);
    try {
      return await fs.readFile(filePath);
    } catch {
      return null;
    }
  }

  /**
   * Delete a PMTiles file
   */
  async deleteTile(name: string): Promise<boolean> {
    const filePath = path.join(this.outputDir, name);
    try {
      await fs.unlink(filePath);
      return true;
    } catch {
      return false;
    }
  }
}

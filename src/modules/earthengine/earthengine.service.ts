import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as ee from '@google/earthengine';
import { Env } from '@/config/env';

@Injectable()
export class EarthEngineService implements OnModuleInit {
  private readonly logger = new Logger(EarthEngineService.name);
  private initialized = false;

  constructor(private readonly configService: ConfigService<Env, true>) {}

  async onModuleInit() {
    const enabled = this.configService.get('GEE_ENABLED', { infer: true });
    if (!enabled) {
      this.logger.warn('Earth Engine is disabled (GEE_ENABLED=false)');
      return;
    }

    const privateKey = this.configService.get('GEE_PRIVATE_KEY', { infer: true });
    const serviceEmail = this.configService.get('GEE_SERVICE_EMAIL', { infer: true });

    if (!privateKey || !serviceEmail) {
      this.logger.warn('Earth Engine credentials not configured');
      return;
    }

    try {
      await this.authenticate(serviceEmail, privateKey);
      this.initialized = true;
      this.logger.log('Earth Engine initialized successfully');
    } catch (error) {
      this.logger.error(`Failed to initialize Earth Engine: ${error}`);
    }
  }

  private authenticate(email: string, key: string): Promise<void> {
    return new Promise((resolve, reject) => {
      ee.data.authenticateViaPrivateKey(
        { client_email: email, private_key: key },
        () => {
          ee.initialize(null, null, resolve, reject);
        },
        reject,
      );
    });
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  getEE() {
    if (!this.initialized) {
      throw new Error('Earth Engine not initialized');
    }
    return ee;
  }

  async getMapUrl(
    image: any,
    visParams: { min?: number; max?: number; palette?: string[]; opacity?: number },
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      image.getMap(visParams, (map: { urlFormat: string }) => {
        if (map?.urlFormat) {
          resolve(map.urlFormat);
        } else {
          reject(new Error('Failed to generate map URL'));
        }
      });
    });
  }

  async getImageInfo(image: any): Promise<any> {
    return new Promise((resolve, reject) => {
      image.getInfo((info: any, error: any) => {
        if (error) reject(error);
        else resolve(info);
      });
    });
  }
}

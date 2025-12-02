import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash } from 'crypto';
import { ConfigService } from '@nestjs/config';
import { Env } from '@/config/env';

export const IS_PUBLIC_KEY = 'isPublic';

export interface ApiKeyPayload {
  id: string;
  name: string;
  clientType: 'frontend' | 'backend' | 'admin';
  permissions: string[];
}

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly configService: ConfigService<Env, true>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const apiKey = this.extractApiKey(request);

    if (!apiKey) {
      throw new UnauthorizedException('API key is required');
    }

    // Validate API key format: gls_<type>_<key>
    const keyMatch = apiKey.match(/^gls_(frontend|backend|admin)_(.+)$/);
    if (!keyMatch) {
      throw new UnauthorizedException('Invalid API key format');
    }

    const [, clientType, keyValue] = keyMatch;

    // Hash the key for comparison
    const salt = this.configService.get('API_KEY_SALT', { infer: true });
    const keyHash = createHash('sha256').update(`${keyValue}${salt}`).digest('hex');

    // TODO: Validate against database when api_keys table is implemented
    // For now, attach basic payload for development
    request.apiKeyPayload = {
      id: keyHash.substring(0, 8),
      name: 'Development Key',
      clientType: clientType as ApiKeyPayload['clientType'],
      permissions: ['layers:read', 'layers:history', 'analytics:read'],
    } satisfies ApiKeyPayload;

    return true;
  }

  private extractApiKey(request: any): string | null {
    const apiKey = request.headers['x-api-key'];
    if (apiKey) return apiKey;

    // Also check Authorization header for Bearer token style
    const authHeader = request.headers['authorization'];
    if (authHeader?.startsWith('Bearer gls_')) {
      return authHeader.substring(7);
    }

    return null;
  }
}

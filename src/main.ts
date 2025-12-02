import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  // Global prefix
  app.setGlobalPrefix('api/v1');

  // Validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );

  // CORS
  app.enableCors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, Postman)
      if (!origin) return callback(null, true);

      const allowedOrigins = [
        'https://app.ibicash.io',
        'https://staging.ibicash.io',
        /\.ibicash\.io$/,
      ];

      if (process.env.NODE_ENV === 'development') {
        allowedOrigins.push('http://localhost:3000', 'http://localhost:3001');
      }

      const isAllowed = allowedOrigins.some((allowed) =>
        typeof allowed === 'string' ? allowed === origin : allowed.test(origin),
      );

      callback(null, isAllowed);
    },
    methods: ['GET', 'HEAD', 'OPTIONS'],
    allowedHeaders: ['X-API-Key', 'Content-Type', 'Accept', 'X-Request-ID'],
    exposedHeaders: [
      'X-RateLimit-Limit',
      'X-RateLimit-Remaining',
      'X-RateLimit-Reset',
      'X-Request-ID',
    ],
    credentials: false,
    maxAge: 86400,
  });

  // Swagger documentation
  const config = new DocumentBuilder()
    .setTitle('Geo Layers Service API')
    .setDescription(
      `
# ibiCash Geo Layers Service

Unified REST API for geospatial data access, providing real-time and historical
data from 14 external sources.

## Authentication
All endpoints require API key authentication via the \`X-API-Key\` header.

## Rate Limiting
Rate limits vary by endpoint and API key tier. See response headers for current limits.

## Response Format
All responses follow GeoJSON format with additional metadata envelope.
    `,
    )
    .setVersion('1.0.0')
    .addApiKey(
      {
        type: 'apiKey',
        name: 'X-API-Key',
        in: 'header',
        description: 'API key for authentication (format: gls_<type>_<key>)',
      },
      'api-key',
    )
    .addTag('health', 'Health check endpoints')
    .addTag('layers', 'Live geospatial data endpoints')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/v1/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      displayRequestDuration: true,
      docExpansion: 'none',
      filter: true,
    },
  });

  const port = process.env.PORT || 3000;
  await app.listen(port);

  logger.log(`Application running on port ${port}`);
  logger.log(`Swagger docs available at http://localhost:${port}/api/v1/docs`);
}

bootstrap();

import 'reflect-metadata';
import { type INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { createSwaggerDocument, SWAGGER_UI_OPTIONS } from './swagger/swagger.setup';

export { createSwaggerDocument };

export function configureApp(app: INestApplication): {
  apiPrefix: string;
  swaggerDocument: OpenAPIObject;
} {
  app.use(helmet());

  const apiPrefix = process.env.API_PREFIX ?? 'api/v1';
  app.setGlobalPrefix(apiPrefix);

  const defaultCorsOrigins = [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3001',
    'http://localhost:8081',
    'http://localhost:19006',
  ];

  const corsOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins.length > 0 ? corsOrigins : defaultCorsOrigins,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const swaggerDocument = createSwaggerDocument(app);
  SwaggerModule.setup('api/docs', app, swaggerDocument, SWAGGER_UI_OPTIONS);

  app.enableShutdownHooks();

  return { apiPrefix, swaggerDocument };
}

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  const { apiPrefix } = configureApp(app);

  const port = Number.parseInt(process.env.API_PORT ?? '3000', 10);
  const host = process.env.API_HOST ?? '0.0.0.0';
  await app.listen(port, host);
  logger.log(`Career Navigator API listening on http://${host}:${port}/${apiPrefix}`);
  logger.log(`OpenAPI Swagger UI available at http://${host}:${port}/api/docs`);
}

if (require.main === module) {
  void bootstrap();
}

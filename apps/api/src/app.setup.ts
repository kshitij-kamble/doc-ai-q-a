import { API_PREFIX } from '@doc-ai/shared';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';

/**
 * Shared by main.ts and the e2e tests. Create the app with
 * `{ bodyParser: false }`: only JSON bodies are parsed, so a cross-site
 * form post arrives empty and fails validation (CSRF, ADR 0009).
 */
export function configureApp(app: NestExpressApplication): NestExpressApplication {
  app.useBodyParser('json', { limit: '100kb' });
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableShutdownHooks();
  return app;
}

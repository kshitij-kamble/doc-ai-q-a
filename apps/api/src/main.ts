import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp } from './app.setup.js';
import { loadEnv } from './config/env.js';

// Not awaited at the top level: on Vercel the module must finish loading
// before the runtime completes listen(), so awaiting it here hangs (ADR 0013).
async function bootstrap(): Promise<void> {
  loadEnv();
  // Imported after loadEnv so module factories see the variables.
  const { AppModule } = await import('./app.module.js');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  configureApp(app);
  await app.listen(process.env.PORT ?? 3000);
}

bootstrap().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});

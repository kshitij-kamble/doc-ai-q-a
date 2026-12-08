import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { configureApp } from './app.setup.js';
import { loadEnv } from './config/env.js';

loadEnv();
// Imported after loadEnv so module factories see the variables.
const { AppModule } = await import('./app.module.js');

const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
configureApp(app);
await app.listen(process.env.PORT ?? 3000);

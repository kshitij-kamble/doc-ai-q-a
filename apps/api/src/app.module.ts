import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { ChatsModule } from './chats/chats.module.js';
import { DatabaseModule } from './db/database.module.js';
import { DocumentsModule } from './documents/documents.module.js';
import { HealthController } from './health/health.controller.js';

@Module({
  imports: [DatabaseModule, AuthModule, DocumentsModule, ChatsModule],
  controllers: [HealthController],
})
export class AppModule {}

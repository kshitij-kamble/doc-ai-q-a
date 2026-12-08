import { AuthenticationModule } from '@nestjs/authentication';
import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { KyselySessionStore } from './kysely-session.store.js';
import { UserSessionProvider } from './user-session.provider.js';
import { UsersRepository } from './users.repository.js';

/**
 * Session-cookie auth (ADRs 0009, 0012). The module's global guard answers
 * 401 on every route not marked `@Public()`.
 */
@Module({
  imports: [
    AuthenticationModule.forRootAsync({
      useFactory: () => ({
        session: {
          absoluteTtl: '30d',
          idleTtl: '7d',
          trustedOrigins: process.env.WEB_ORIGIN ? [process.env.WEB_ORIGIN] : [],
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [KyselySessionStore, UserSessionProvider, UsersRepository, AuthService],
})
export class AuthModule {}

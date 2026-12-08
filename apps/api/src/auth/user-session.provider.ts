import type { User } from '@doc-ai/shared';
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import './authentication-types.js';

/** Reads the session cookie; the store already joined the user (`{ id, email }` only). */
@Injectable()
export class UserSessionProvider extends SessionCookieProvider<User> {
  constructor(registry: AuthenticationRegistry) {
    super();
    registry.registerProvider(this);
  }

  protected validate(session: SessionRecord): User | null {
    return session.extra?.user ?? null;
  }
}

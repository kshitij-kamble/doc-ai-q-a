import type { LoginRequest, SignupRequest, User } from '@doc-ai/shared';
import { PasswordHasher, SignInService } from '@nestjs/authentication';
import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { UsersRepository } from './users.repository.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwords: PasswordHasher,
    private readonly signIns: SignInService,
  ) {}

  /** Creates the account and signs it in. Emails arrive normalised by `emailSchema`. */
  async signup({ email, password }: SignupRequest): Promise<User> {
    const user = await this.users.insert(email, await this.passwords.hash(password));
    if (!user) throw new ConflictException('email_taken');
    await this.signIns.signIn(user.id, { method: 'password' });
    return user;
  }

  /**
   * Same 401 for an unknown email and a wrong password. `verify()` with no
   * hash checks a dummy one, so timing doesn't tell them apart either.
   */
  async login({ email, password }: LoginRequest): Promise<User> {
    const found = await this.users.findCredentials(email);
    const valid = await this.passwords.verify(password, found?.passwordHash);
    if (!valid || !found) throw new UnauthorizedException('invalid_credentials');
    await this.signIns.signIn(found.user.id, { method: 'password' });
    return found.user;
  }

  async logout(): Promise<void> {
    await this.signIns.signOut();
  }
}

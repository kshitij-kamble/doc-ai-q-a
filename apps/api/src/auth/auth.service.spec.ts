import { emailSchema } from '@doc-ai/shared';
import type { PasswordHasher, SignInService } from '@nestjs/authentication';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service.js';
import type { UsersRepository } from './users.repository.js';

describe('emailSchema', () => {
  it('trims and lowercases', () => {
    expect(emailSchema.parse('  A.B@Example.COM ')).toBe('a.b@example.com');
  });
});

describe('AuthService.login', () => {
  it('still verifies against a (dummy) hash when the email is unknown', async () => {
    const verify = vi.fn().mockResolvedValue(false);
    const signIn = vi.fn();
    const service = new AuthService(
      { findCredentials: vi.fn().mockResolvedValue(undefined) } as unknown as UsersRepository,
      { verify } as unknown as PasswordHasher,
      { signIn } as unknown as SignInService,
    );
    await expect(service.login({ email: 'x@example.test', password: 'pw' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(verify).toHaveBeenCalledWith('pw', undefined);
    expect(signIn).not.toHaveBeenCalled();
  });
});

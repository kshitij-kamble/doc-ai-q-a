import {
  type LoginRequest,
  loginSchema,
  type SignupRequest,
  signupSchema,
  type User,
  type UserResponse,
} from '@doc-ai/shared';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { AuthService } from './auth.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('signup')
  async signup(@Body({ schema: signupSchema }) body: SignupRequest): Promise<UserResponse> {
    return { user: await this.auth.signup(body) };
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body({ schema: loginSchema }) body: LoginRequest): Promise<UserResponse> {
    return { user: await this.auth.login(body) };
  }

  @Post('logout')
  @HttpCode(204)
  async logout(): Promise<void> {
    await this.auth.logout();
  }

  @Get('me')
  me(@CurrentUser() user: User): UserResponse {
    return { user };
  }
}

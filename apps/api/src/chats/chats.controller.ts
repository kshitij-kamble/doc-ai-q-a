import { type Chat, type CreateChatRequest, createChatSchema, type User } from '@doc-ai/shared';
import { CurrentUser } from '@nestjs/authentication';
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { parseIdOr404 } from '../common/parse-id.js';
import { ChatsService } from './chats.service.js';

/** Temporary scaffolding to prove per-user scoping; #6 replaces creation. */
@Controller('chats')
export class ChatsController {
  constructor(private readonly chats: ChatsService) {}

  @Get()
  async list(@CurrentUser() user: User): Promise<{ chats: Chat[] }> {
    return { chats: await this.chats.list(user.id) };
  }

  @Post()
  async create(
    @CurrentUser() user: User,
    @Body({ schema: createChatSchema }) body: CreateChatRequest,
  ): Promise<{ chat: Chat }> {
    return { chat: await this.chats.create(user.id, body.title) };
  }

  @Get(':id')
  async get(@CurrentUser() user: User, @Param('id') id: string): Promise<{ chat: Chat }> {
    return { chat: await this.chats.get(user.id, parseIdOr404(id)) };
  }
}

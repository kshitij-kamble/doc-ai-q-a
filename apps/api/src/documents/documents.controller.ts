import {
  type CreateDocumentRequest,
  createDocumentSchema,
  type Document,
  type User,
} from '@doc-ai/shared';
import { CurrentUser } from '@nestjs/authentication';
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { parseIdOr404 } from '../common/parse-id.js';
import { DocumentsService } from './documents.service.js';

/** Temporary scaffolding to prove per-user scoping; #6 replaces creation. */
@Controller('documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get()
  async list(@CurrentUser() user: User): Promise<{ documents: Document[] }> {
    return { documents: await this.documents.list(user.id) };
  }

  @Post()
  async create(
    @CurrentUser() user: User,
    @Body({ schema: createDocumentSchema }) body: CreateDocumentRequest,
  ): Promise<{ document: Document }> {
    return { document: await this.documents.create(user.id, body.title) };
  }

  @Get(':id')
  async get(@CurrentUser() user: User, @Param('id') id: string): Promise<{ document: Document }> {
    return { document: await this.documents.get(user.id, parseIdOr404(id)) };
  }
}

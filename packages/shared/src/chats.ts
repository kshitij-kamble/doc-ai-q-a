import { z } from 'zod';
import { titleSchema } from './documents.js';

export const createChatSchema = z.object({ title: titleSchema });
export type CreateChatRequest = z.infer<typeof createChatSchema>;

/** Temporary shape: #6 links a chat to documents and adds messages. */
export interface Chat {
  id: string;
  title: string;
  createdAt: string;
}

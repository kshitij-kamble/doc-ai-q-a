import { z } from 'zod';

export const titleSchema = z.string().trim().min(1).max(200);

export const createDocumentSchema = z.object({ title: titleSchema });
export type CreateDocumentRequest = z.infer<typeof createDocumentSchema>;

/** Temporary shape: #6 adds the file, page count and ingest status. */
export interface Document {
  id: string;
  title: string;
  createdAt: string;
}

import { NotFoundException } from '@nestjs/common';
import { z } from 'zod';

const uuid = z.uuid();

/**
 * A malformed id is answered exactly like another user's or a missing one:
 * 404, so ids reveal nothing (AC 3).
 */
export function parseIdOr404(id: string): string {
  if (!uuid.safeParse(id).success) throw new NotFoundException();
  return id;
}

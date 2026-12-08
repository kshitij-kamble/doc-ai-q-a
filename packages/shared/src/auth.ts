import { z } from 'zod';

/** Trimmed and lowercased, so `" A@B.com "` and `"a@b.com"` are one account. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** 12 to 128 characters; no composition rules. */
export const passwordSchema = z.string().min(12).max(128);

export const signupSchema = z.object({ email: emailSchema, password: passwordSchema });
export type SignupRequest = z.infer<typeof signupSchema>;

/** Login checks only the shape: a wrong length is just a wrong password. */
export const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(128) });
export type LoginRequest = z.infer<typeof loginSchema>;

export interface User {
  id: string;
  email: string;
}

export interface UserResponse {
  user: User;
}

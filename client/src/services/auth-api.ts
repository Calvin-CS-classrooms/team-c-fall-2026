// Account requests to the Express server. Supabase Auth keeps the accounts
// (with hashed passwords) and emails the sign-up code.

import { postJson, type AuthSession } from '@/services/api-client';
import type { User } from '@/types';

export interface CreateAccountInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

export interface CreateAccountResult {
  /** The account's email (normalized by the server), where the code was sent. */
  email: string;
  message: string;
}

/** A logged-in student: their account and the tokens to send with writes. */
export interface AuthResult {
  user: User;
  session: AuthSession;
}

/**
 * Creates an account and emails a code to confirm it (see verifyAccount).
 *
 * @throws ApiError with a message to show, e.g. for an email that already
 *   has an account (409) or when the server can't be reached (status 0).
 */
export function createAccount(input: CreateAccountInput): Promise<CreateAccountResult> {
  return postJson<CreateAccountResult>('/api/auth/signup', input);
}

/**
 * Confirms the account with the emailed code, which also logs the student in.
 *
 * @throws ApiError 400 with field "code" for a wrong or expired code.
 */
export function verifyAccount(email: string, code: string): Promise<AuthResult> {
  return postJson<AuthResult>('/api/auth/verify', { email, code });
}

/** Emails a new sign-up code. */
export function resendCode(email: string): Promise<{ email: string; message: string }> {
  return postJson('/api/auth/resend', { email });
}

/**
 * Logs in with an email and password.
 *
 * @throws ApiError 401 for a wrong email or password, 403 (field "code") if
 *   the email hasn't been confirmed with its code yet.
 */
export function logIn(email: string, password: string): Promise<AuthResult> {
  return postJson<AuthResult>('/api/auth/login', { email, password });
}

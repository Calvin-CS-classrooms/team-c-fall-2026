// A stand-in for services/auth-api in tests that render the AppProvider, so
// logging in needs no server. Use it with:
//   jest.mock('@/services/auth-api', () => jest.requireActual('./support/fake-auth-api'));
// Any @calvin.edu email logs in as user 1, named after the email.
import type { AuthResult } from '@/services/auth-api';

export const FAKE_SESSION = { accessToken: 'test-access', refreshToken: 'test-refresh', expiresAt: 0 };

function nameParts(email: string): [string, string | null] {
  const parts = email
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1));
  return [parts[0] ?? '', parts[1] ?? null];
}

export const logIn = jest.fn(async (email: string): Promise<AuthResult> => {
  const [firstName, lastName] = nameParts(email);
  return {
    user: {
      id: 1,
      firstName,
      lastName,
      email,
      createdAt: new Date().toISOString(),
      isVerified: true,
      isAnonymous: false,
      hasLocationAccess: false,
      numRatings: 0,
      allowsNotifications: true,
      deletionScheduledFor: null,
    },
    session: FAKE_SESSION,
  };
});

export const createAccount = jest.fn();
export const verifyAccount = jest.fn();
export const resendCode = jest.fn();

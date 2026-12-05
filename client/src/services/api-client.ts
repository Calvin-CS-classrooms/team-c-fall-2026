// Shared HTTP helper for talking to the Express REST API.

const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

// Give up quickly when the server isn't running so the app can fall back to bundled data.
const REQUEST_TIMEOUT_MS = 3000;

/** An error response from the API, carrying the server's message and, when given, the form field it is about. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly field?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Fetches `path` (e.g. "/api/ratings") from the API server and parses the JSON body.
 *
 * Rejects when the request takes longer than 3 seconds (the request is
 * aborted), when the network fails, when the server answers with a non-2xx
 * status (an ApiError, "API returned 500"), or when the body is not valid JSON.
 */
export async function fetchJson<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, signal: controller.signal });
  } finally {
    // The timeout only guards the connection; once headers arrive it is no longer needed.
    clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new ApiError(response.status, `API returned ${response.status}`);
  }

  // DELETE and 204 responses may have no body.
  if (response.status === 204 || response.headers?.get("content-length") === "0") {
    return undefined as unknown as T;
  }

  return (await response.json()) as T;
}

// Sending a sign-up email can take a few seconds, so allow longer than GETs.
const POST_TIMEOUT_MS = 15000;

/**
 * POSTs `body` as JSON to `path` and parses the JSON response.
 *
 * @throws ApiError with the server's `error` message and `field` for a
 *   non-2xx response ("API returned 500" if it gave no message), or with
 *   status 0 when the server can't be reached or doesn't answer in time.
 */
export async function postJson<T>(path: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), POST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Make sure it's running, then try again.");
  } finally {
    clearTimeout(timeout);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? `API returned ${response.status}`, data?.field);
  }
  return data as T;
}

// --- Login session ----------------------------------------------------------

/** The tokens from signing up or logging in (POST /api/auth/verify or /login). */
export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  /** When the access token expires, in seconds since 1970. */
  expiresAt: number;
}

// Kept in memory only: closing the app logs the student out.
let currentSession: AuthSession | null = null;
let sessionListener: ((session: AuthSession | null) => void) | null = null;
let refreshing: Promise<AuthSession | null> | null = null;

/** Sets (or clears, with null) the session whose token is sent with writes. */
export function setAuthSession(session: AuthSession | null) {
  currentSession = session;
}

/**
 * Registers the function told when the session is renewed or has run out
 * (null: the student must log in again). The app context uses it.
 */
export function onAuthSessionChange(listener: ((session: AuthSession | null) => void) | null) {
  sessionListener = listener;
}

// Swaps the refresh token for a new session. Several writes failing at once
// share one refresh.
function refreshAuthSession(): Promise<AuthSession | null> {
  const refreshToken = currentSession?.refreshToken;
  if (!refreshToken) return Promise.resolve(null);
  refreshing ??= postJson<{ session: AuthSession }>('/api/auth/refresh', { refreshToken })
    .then(({ session }) => session)
    .catch(() => null)
    .then((session) => {
      currentSession = session;
      sessionListener?.(session);
      return session;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/**
 * Like fetchJson, but sends the logged-in student's access token
 * ("Authorization: Bearer ..."), which the server requires for writes. When
 * the token has expired (401), renews it once and retries.
 *
 * @throws ApiError 401 when no one is logged in or the session can't be
 *   renewed, plus everything fetchJson throws.
 */
export async function authFetchJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const send = (session: AuthSession | null) => {
    if (!session) throw new ApiError(401, 'Please log in first.');
    return fetchJson<T>(path, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${session.accessToken}` },
    });
  };

  try {
    return await send(currentSession);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401 || !currentSession) throw error;
    return send(await refreshAuthSession());
  }
}

// Tests that writes send the login token, renew it once when it has expired,
// and report a session that can't be renewed. fetch is mocked.
import { ApiError, authFetchJson, onAuthSessionChange, setAuthSession } from '@/services/api-client';
import { logIn, resendCode, verifyAccount } from '@/services/auth-api';
import { submitRating } from '@/services/campus-api';

const SESSION = { accessToken: 'old-access', refreshToken: 'refresh-1', expiresAt: 0 };
const RENEWED = { accessToken: 'new-access', refreshToken: 'refresh-2', expiresAt: 0 };

function response(status: number, body: unknown = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    json: () => Promise.resolve(body),
  };
}

const originalFetch = globalThis.fetch;
let fetchMock: jest.Mock;

beforeEach(() => {
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  setAuthSession(SESSION);
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  setAuthSession(null);
  onAuthSessionChange(null);
});

const authorizationOf = (call: number) => fetchMock.mock.calls[call][1].headers.Authorization;

describe('authFetchJson', () => {
  it('sends the access token as a Bearer header', async () => {
    fetchMock.mockResolvedValue(response(201, { id: 1 }));

    await submitRating({ spaceId: 3, numStars: 4, crowdRating: 40, perceivedNoise: 'lowBuzz' });

    expect(authorizationOf(0)).toBe('Bearer old-access');
    expect(fetchMock.mock.calls[0][1].headers['Content-Type']).toBe('application/json');
  });

  it('renews an expired token once and retries', async () => {
    const listener = jest.fn();
    onAuthSessionChange(listener);
    fetchMock
      .mockResolvedValueOnce(response(401, { error: 'expired' }))
      .mockResolvedValueOnce(response(200, { session: RENEWED }))
      .mockResolvedValueOnce(response(200, { ok: true }));

    await expect(authFetchJson('/api/users/1', { method: 'PATCH' })).resolves.toEqual({ ok: true });

    expect(fetchMock.mock.calls[1][0]).toMatch(/\/api\/auth\/refresh$/);
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ refreshToken: 'refresh-1' });
    expect(authorizationOf(2)).toBe('Bearer new-access');
    expect(listener).toHaveBeenCalledWith(RENEWED);
  });

  it('reports the session as over when it cannot be renewed', async () => {
    const listener = jest.fn();
    onAuthSessionChange(listener);
    fetchMock
      .mockResolvedValueOnce(response(401))
      .mockResolvedValueOnce(response(401, { error: 'Your session has expired.' }));

    await expect(authFetchJson('/api/users/1')).rejects.toMatchObject({ status: 401 });

    expect(listener).toHaveBeenCalledWith(null);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('fails without contacting the server when no one is logged in', async () => {
    setAuthSession(null);

    await expect(authFetchJson('/api/ratings', { method: 'POST' })).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not retry other errors', async () => {
    fetchMock.mockResolvedValueOnce(response(403, { error: 'not yours' }));

    await expect(authFetchJson('/api/ratings/1', { method: 'DELETE' })).rejects.toMatchObject({ status: 403 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('auth-api', () => {
  it('verifyAccount posts the email and code', async () => {
    fetchMock.mockResolvedValue(response(200, { user: { id: 1 }, session: SESSION }));

    await expect(verifyAccount('jane@calvin.edu', '123456')).resolves.toEqual({ user: { id: 1 }, session: SESSION });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/auth\/verify$/);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ email: 'jane@calvin.edu', code: '123456' });
  });

  it('resendCode posts the email', async () => {
    fetchMock.mockResolvedValue(response(200, { email: 'jane@calvin.edu', message: 'sent' }));

    await resendCode('jane@calvin.edu');

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/auth\/resend$/);
  });

  it("logIn throws the server's message and field", async () => {
    fetchMock.mockResolvedValue(response(403, { error: 'Please confirm your email.', field: 'code' }));

    await expect(logIn('jane@calvin.edu', 'pw')).rejects.toMatchObject({
      status: 403,
      field: 'code',
      message: 'Please confirm your email.',
    });
  });
});

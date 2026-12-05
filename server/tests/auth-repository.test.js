// Tests the Supabase Auth calls in the Supabase data layer with a mocked
// Supabase client: what each one sends and how it reads the response.

const mockAuth = {
  signUp: jest.fn(),
  verifyOtp: jest.fn(),
  resend: jest.fn(),
  signInWithPassword: jest.fn(),
  refreshSession: jest.fn(),
  getUser: jest.fn(),
};

jest.mock("@supabase/supabase-js", () => ({
  createClient: jest.fn(() => ({ auth: mockAuth })),
}));

// config/supabase.js refuses to load without credentials, so give it placeholders.
process.env.SUPABASE_URL = "https://example.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";

const { createClient } = require("@supabase/supabase-js");
const repository = require("../data/supabase-repository");

const input = { email: "jane@calvin.edu", password: "correct horse", firstName: "Jane", lastName: "Doe" };
const supabaseUser = { id: "uuid-1", email: "jane@calvin.edu", user_metadata: { firstName: "Jane", lastName: "Doe" } };
const supabaseSession = { access_token: "access", refresh_token: "refresh", expires_at: 123 };
const signedIn = { data: { user: supabaseUser, session: supabaseSession }, error: null };
const expectedSignIn = {
  authUser: { authId: "uuid-1", email: "jane@calvin.edu", firstName: "Jane", lastName: "Doe" },
  session: { accessToken: "access", refreshToken: "refresh", expiresAt: 123 },
};

beforeEach(() => {
  for (const fn of Object.values(mockAuth)) fn.mockReset();
  createClient.mockClear();
});

describe("signUpAuthUser", () => {

  test("signs up with the email and password and stores the name as user metadata", async () => {
    mockAuth.signUp.mockResolvedValue({ data: { user: { id: "uuid-1", identities: [{ id: "i1" }] } }, error: null });

    await expect(repository.signUpAuthUser(input)).resolves.toEqual({ authId: "uuid-1", alreadyRegistered: false });
    expect(mockAuth.signUp).toHaveBeenCalledWith({
      email: "jane@calvin.edu",
      password: "correct horse",
      options: { data: { firstName: "Jane", lastName: "Doe" } },
    });
  });

  test("uses a fresh client, so the shared one never signs in as a student", async () => {
    mockAuth.signUp.mockResolvedValue({ data: { user: { id: "uuid-1", identities: [{ id: "i1" }] } }, error: null });

    await repository.signUpAuthUser(input);

    expect(createClient).toHaveBeenCalledWith("https://example.supabase.co", "test-key", {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    });
  });

  test("reports an existing account when Supabase returns a user with no identities", async () => {
    // With email confirmation on, Supabase hides existing accounts by
    // returning an obfuscated user whose identities list is empty.
    mockAuth.signUp.mockResolvedValue({ data: { user: { id: "fake", identities: [] } }, error: null });

    await expect(repository.signUpAuthUser(input)).resolves.toEqual({ authId: null, alreadyRegistered: true });
  });

  test("reports an existing account for the user_already_exists error", async () => {
    mockAuth.signUp.mockResolvedValue({
      data: { user: null },
      error: { code: "user_already_exists", message: "User already registered" },
    });

    await expect(repository.signUpAuthUser(input)).resolves.toEqual({ authId: null, alreadyRegistered: true });
  });

  test("throws other Supabase errors with their code", async () => {
    mockAuth.signUp.mockResolvedValue({
      data: { user: null },
      error: { code: "weak_password", message: "Password is too weak", status: 422 },
    });

    await expect(repository.signUpAuthUser(input)).rejects.toMatchObject({
      code: "weak_password",
      status: 422,
      message: "Password is too weak",
    });
  });

});

describe("verifySignUpCode", () => {

  test("verifies the emailed code and returns the account and session", async () => {
    mockAuth.verifyOtp.mockResolvedValue(signedIn);

    await expect(repository.verifySignUpCode("jane@calvin.edu", "123456")).resolves.toEqual(expectedSignIn);
    expect(mockAuth.verifyOtp).toHaveBeenCalledWith({ email: "jane@calvin.edu", token: "123456", type: "email" });
  });

  test("throws a wrong or expired code's error with its code", async () => {
    mockAuth.verifyOtp.mockResolvedValue({ data: {}, error: { code: "otp_expired", message: "Token has expired" } });

    await expect(repository.verifySignUpCode("jane@calvin.edu", "000000")).rejects.toMatchObject({
      code: "otp_expired",
    });
  });

});

describe("resendSignUpCode", () => {

  test("asks Supabase to resend the sign-up email", async () => {
    mockAuth.resend.mockResolvedValue({ data: {}, error: null });

    await repository.resendSignUpCode("jane@calvin.edu");

    expect(mockAuth.resend).toHaveBeenCalledWith({ type: "signup", email: "jane@calvin.edu" });
  });

  test("throws Supabase's error", async () => {
    mockAuth.resend.mockResolvedValue({ data: {}, error: { code: "over_email_send_rate_limit", message: "slow down" } });

    await expect(repository.resendSignUpCode("jane@calvin.edu")).rejects.toMatchObject({
      code: "over_email_send_rate_limit",
    });
  });

});

describe("signInWithPassword", () => {

  test("signs in and returns the account and session", async () => {
    mockAuth.signInWithPassword.mockResolvedValue(signedIn);

    await expect(repository.signInWithPassword("jane@calvin.edu", "correct horse")).resolves.toEqual(expectedSignIn);
    expect(mockAuth.signInWithPassword).toHaveBeenCalledWith({ email: "jane@calvin.edu", password: "correct horse" });
  });

  test("throws a wrong password's error with its code", async () => {
    mockAuth.signInWithPassword.mockResolvedValue({
      data: {},
      error: { code: "invalid_credentials", message: "Invalid login credentials" },
    });

    await expect(repository.signInWithPassword("jane@calvin.edu", "nope")).rejects.toMatchObject({
      code: "invalid_credentials",
    });
  });

});

describe("refreshSession", () => {

  test("swaps the refresh token for a new session", async () => {
    mockAuth.refreshSession.mockResolvedValue(signedIn);

    await expect(repository.refreshSession("refresh")).resolves.toEqual(expectedSignIn);
    expect(mockAuth.refreshSession).toHaveBeenCalledWith({ refresh_token: "refresh" });
  });

});

describe("getAuthUserFromToken", () => {

  test("returns the account a valid token belongs to", async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: supabaseUser }, error: null });

    await expect(repository.getAuthUserFromToken("access")).resolves.toEqual(expectedSignIn.authUser);
    expect(mockAuth.getUser).toHaveBeenCalledWith("access");
  });

  test("returns null for a bad or expired token", async () => {
    mockAuth.getUser.mockResolvedValue({ data: { user: null }, error: { message: "invalid JWT" } });

    await expect(repository.getAuthUserFromToken("forged")).resolves.toBeNull();
  });

});

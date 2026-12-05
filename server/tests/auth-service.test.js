// Tests the account business logic (services/auth-service.js) with the data
// layer mocked, so no Supabase project or email is involved.

jest.mock("../data", () => ({
  signUpAuthUser: jest.fn(),
  verifySignUpCode: jest.fn(),
  resendSignUpCode: jest.fn(),
  signInWithPassword: jest.fn(),
  refreshSession: jest.fn(),
  getAuthUserFromToken: jest.fn(),
  getUserByAuthId: jest.fn(),
  getUserByEmail: jest.fn(),
  updateUser: jest.fn(),
  createUser: jest.fn(),
}));

const repository = require("../data");
const {
  createAccount,
  verifyAccount,
  resendCode,
  logIn,
  refresh,
  authenticate,
} = require("../services/auth-service");

const valid = {
  firstName: "  Jane ",
  lastName: " Doe ",
  email: "  Jane.Doe@Calvin.edu ",
  password: "correct horse",
};

const authUser = { authId: "uuid-1", email: "jane.doe@calvin.edu", firstName: "Jane", lastName: "Doe" };
const session = { accessToken: "access", refreshToken: "refresh", expiresAt: 123 };
const userRow = { id: 7, authId: "uuid-1", email: "jane.doe@calvin.edu", firstName: "Jane" };
const supabaseError = (code) => Object.assign(new Error("supabase says no"), { code });

beforeEach(() => {
  jest.resetAllMocks();
  repository.signUpAuthUser.mockResolvedValue({ authId: "uuid-1", alreadyRegistered: false });
  repository.verifySignUpCode.mockResolvedValue({ authUser, session });
  repository.signInWithPassword.mockResolvedValue({ authUser, session });
  repository.refreshSession.mockResolvedValue({ authUser, session });
  repository.getUserByAuthId.mockResolvedValue(null);
  repository.getUserByEmail.mockResolvedValue(null);
  repository.createUser.mockImplementation(async (fields) => ({ id: 7, ...fields }));
});

describe("createAccount", () => {

  test("signs up with a trimmed, lower-case email and trimmed names", async () => {
    const result = await createAccount(valid);

    expect(repository.signUpAuthUser).toHaveBeenCalledWith({
      email: "jane.doe@calvin.edu",
      password: "correct horse",
      firstName: "Jane",
      lastName: "Doe",
    });
    expect(result).toEqual({ email: "jane.doe@calvin.edu" });
  });

  test("treats a blank last name as no last name", async () => {
    await createAccount({ ...valid, lastName: "   " });

    expect(repository.signUpAuthUser).toHaveBeenCalledWith(expect.objectContaining({ lastName: null }));
  });

  test.each([
    ["a non-Calvin email", { email: "jane@gmail.com" }, "email"],
    ["a missing email", { email: "" }, "email"],
    ["a missing first name", { firstName: "  " }, "firstName"],
    ["a first name over 50 characters", { firstName: "J".repeat(51) }, "firstName"],
    ["a password under 8 characters", { password: "short" }, "password"],
    ["a password over 72 characters", { password: "p".repeat(73) }, "password"],
  ])("rejects %s with a 400 on that field, without calling Supabase", async (_label, change, field) => {
    await expect(createAccount({ ...valid, ...change })).rejects.toMatchObject({ status: 400, field });
    expect(repository.signUpAuthUser).not.toHaveBeenCalled();
  });

  test("rejects a request with no body", async () => {
    await expect(createAccount(undefined)).rejects.toMatchObject({ status: 400 });
  });

  test("returns 409 when the email already has an account", async () => {
    repository.signUpAuthUser.mockResolvedValue({ authId: null, alreadyRegistered: true });

    await expect(createAccount(valid)).rejects.toMatchObject({
      status: 409,
      message: expect.stringMatching(/already exists/i),
    });
  });

  test.each([
    ["weak_password", 400, /password is too weak/i],
    ["over_email_send_rate_limit", 429, /too many/i],
    ["email_address_not_authorized", 503, /SMTP/],
    ["signup_disabled", 503, /disabled/i],
  ])("turns Supabase's %s error into a %s with a clear message", async (code, status, message) => {
    repository.signUpAuthUser.mockRejectedValue(supabaseError(code));

    await expect(createAccount(valid)).rejects.toMatchObject({ status, message: expect.stringMatching(message) });
  });

  test("explains when Supabase can't send the email (e.g. wrong SMTP settings)", async () => {
    repository.signUpAuthUser.mockRejectedValue(
      Object.assign(new Error("Error sending confirmation email"), { status: 500, code: "unexpected_failure" }),
    );

    await expect(createAccount(valid)).rejects.toMatchObject({ status: 502, message: expect.stringMatching(/SMTP/) });
  });

  test("passes unexpected errors through unchanged", async () => {
    const unexpected = new Error("connection reset");
    repository.signUpAuthUser.mockRejectedValue(unexpected);

    await expect(createAccount(valid)).rejects.toBe(unexpected);
  });

});

describe("verifyAccount", () => {

  test("checks the code and creates a verified users row linked to the account", async () => {
    const result = await verifyAccount({ email: " Jane.Doe@calvin.edu ", code: " 123 456 " });

    expect(repository.verifySignUpCode).toHaveBeenCalledWith("jane.doe@calvin.edu", "123456");
    expect(repository.createUser).toHaveBeenCalledWith({
      authId: "uuid-1",
      email: "jane.doe@calvin.edu",
      firstName: "Jane",
      lastName: "Doe",
      // Every column is sent: the live table has no defaults.
      createdAt: expect.any(String),
      isVerified: true,
      isAnonymous: false,
      hasLocationAccess: false,
      numRatings: 0,
      allowsNotifications: false,
      deletionScheduledFor: null,
    });
    expect(result).toEqual({ user: expect.objectContaining({ id: 7, authId: "uuid-1" }), session });
  });

  test("links an existing users row with the same email instead of adding another", async () => {
    repository.getUserByEmail.mockResolvedValue({ id: 3, email: "jane.doe@calvin.edu" });
    repository.updateUser.mockResolvedValue({ id: 3, authId: "uuid-1" });

    const { user } = await verifyAccount({ email: "jane.doe@calvin.edu", code: "123456" });

    expect(repository.updateUser).toHaveBeenCalledWith(3, { authId: "uuid-1", isVerified: true });
    expect(repository.createUser).not.toHaveBeenCalled();
    expect(user.id).toBe(3);
  });

  test("reuses the users row that is already linked", async () => {
    repository.getUserByAuthId.mockResolvedValue(userRow);

    const { user } = await verifyAccount({ email: "jane.doe@calvin.edu", code: "123456" });

    expect(user).toBe(userRow);
    expect(repository.createUser).not.toHaveBeenCalled();
  });

  test.each([["empty", ""], ["letters", "abcdef"], ["too short", "123"]])(
    "rejects a %s code without calling Supabase",
    async (_label, code) => {
      await expect(verifyAccount({ email: "jane.doe@calvin.edu", code })).rejects.toMatchObject({
        status: 400,
        field: "code",
      });
      expect(repository.verifySignUpCode).not.toHaveBeenCalled();
    },
  );

  test("turns a wrong or expired code into a 400 on the code field", async () => {
    repository.verifySignUpCode.mockRejectedValue(supabaseError("otp_expired"));

    await expect(verifyAccount({ email: "jane.doe@calvin.edu", code: "000000" })).rejects.toMatchObject({
      status: 400,
      field: "code",
      message: expect.stringMatching(/wrong or has expired/),
    });
  });

});

describe("resendCode", () => {

  test("sends a new code to the normalized email", async () => {
    await expect(resendCode({ email: "Jane.Doe@calvin.edu" })).resolves.toEqual({ email: "jane.doe@calvin.edu" });
    expect(repository.resendSignUpCode).toHaveBeenCalledWith("jane.doe@calvin.edu");
  });

  test("turns the email rate limit into a 429", async () => {
    repository.resendSignUpCode.mockRejectedValue(supabaseError("over_email_send_rate_limit"));

    await expect(resendCode({ email: "jane.doe@calvin.edu" })).rejects.toMatchObject({ status: 429 });
  });

});

describe("logIn", () => {

  test("signs in and returns the users row with the session", async () => {
    repository.getUserByAuthId.mockResolvedValue(userRow);

    await expect(logIn({ email: "Jane.Doe@calvin.edu", password: "correct horse" })).resolves.toEqual({
      user: userRow,
      session,
    });
    expect(repository.signInWithPassword).toHaveBeenCalledWith("jane.doe@calvin.edu", "correct horse");
  });

  test("rejects a missing password without calling Supabase", async () => {
    await expect(logIn({ email: "jane.doe@calvin.edu" })).rejects.toMatchObject({ status: 400, field: "password" });
    expect(repository.signInWithPassword).not.toHaveBeenCalled();
  });

  test("turns a wrong password into a 401", async () => {
    repository.signInWithPassword.mockRejectedValue(supabaseError("invalid_credentials"));

    await expect(logIn({ email: "jane.doe@calvin.edu", password: "nope nope" })).rejects.toMatchObject({
      status: 401,
      message: "Email or password is incorrect.",
    });
  });

  test("asks for the code when the email isn't confirmed yet", async () => {
    repository.signInWithPassword.mockRejectedValue(supabaseError("email_not_confirmed"));

    await expect(logIn({ email: "jane.doe@calvin.edu", password: "correct horse" })).rejects.toMatchObject({
      status: 403,
      field: "code",
    });
  });

});

describe("refresh", () => {

  test("swaps the refresh token for a new session", async () => {
    repository.getUserByAuthId.mockResolvedValue(userRow);

    await expect(refresh({ refreshToken: "refresh" })).resolves.toEqual({ user: userRow, session });
    expect(repository.refreshSession).toHaveBeenCalledWith("refresh");
  });

  test("returns 401 without a refresh token", async () => {
    await expect(refresh({})).rejects.toMatchObject({ status: 401 });
  });

  test("returns 401 for a used or unknown refresh token", async () => {
    repository.refreshSession.mockRejectedValue(supabaseError("refresh_token_not_found"));

    await expect(refresh({ refreshToken: "old" })).rejects.toMatchObject({ status: 401 });
  });

});

describe("authenticate", () => {

  test("returns the users row for a valid token", async () => {
    repository.getAuthUserFromToken.mockResolvedValue(authUser);
    repository.getUserByAuthId.mockResolvedValue(userRow);

    await expect(authenticate("access")).resolves.toBe(userRow);
    expect(repository.getAuthUserFromToken).toHaveBeenCalledWith("access");
  });

  test("returns null for a bad token", async () => {
    repository.getAuthUserFromToken.mockResolvedValue(null);

    await expect(authenticate("forged")).resolves.toBeNull();
  });

  test("returns null without a token, without calling Supabase", async () => {
    await expect(authenticate("")).resolves.toBeNull();
    expect(repository.getAuthUserFromToken).not.toHaveBeenCalled();
  });

});

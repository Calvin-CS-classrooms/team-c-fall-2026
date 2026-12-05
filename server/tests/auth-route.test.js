// Tests the account routes (/api/auth/*) and the token check end to end
// against the mock data layer (USE_MOCK_DATA=true in jest.setup.js), so no
// email is sent. Every mock sign-up code is MOCK_SIGNUP_CODE.

const request = require("supertest");
const app = require("../app");
const { MOCK_SIGNUP_CODE } = require("../data/mock-repository");

// Each test uses its own email, because the mock data layer remembers sign-ups.
const body = (email) => ({ firstName: "Jane", lastName: "Doe", email, password: "correct horse" });

const signUp = (email) => request(app).post("/api/auth/signup").send(body(email));
const verify = (email, code = MOCK_SIGNUP_CODE) => request(app).post("/api/auth/verify").send({ email, code });

describe("POST /api/auth/signup", () => {

  test("creates the account and says a code was emailed", async () => {
    const response = await signUp("route.new@calvin.edu");

    expect(response.statusCode).toBe(201);
    expect(response.body).toEqual({
      email: "route.new@calvin.edu",
      message: expect.stringMatching(/sent a code/i),
    });
  });

  test("lets an unconfirmed account sign up again (to get a new code)", async () => {
    await signUp("route.again@calvin.edu");
    const response = await signUp("route.again@calvin.edu");

    expect(response.statusCode).toBe(201);
  });

  test("returns 409 once the email's account is confirmed", async () => {
    await signUp("route.twice@calvin.edu");
    await verify("route.twice@calvin.edu");
    const response = await signUp("route.twice@calvin.edu");

    expect(response.statusCode).toBe(409);
    expect(response.body.error).toMatch(/already exists/i);
  });

  test("returns 400 with the field name for a non-Calvin email", async () => {
    const response = await signUp("jane@gmail.com");

    expect(response.statusCode).toBe(400);
    expect(response.body).toEqual({ error: expect.stringMatching(/calvin\.edu/), field: "email" });
  });

  test("returns 400 for an empty body", async () => {
    const response = await request(app).post("/api/auth/signup").send({});

    expect(response.statusCode).toBe(400);
  });

  test("answers CORS preflight for the Expo web client", async () => {
    const response = await request(app)
      .options("/api/auth/signup")
      .set("Origin", "http://localhost:8081")
      .set("Access-Control-Request-Method", "POST");

    expect(response.statusCode).toBe(204);
  });

});

describe("POST /api/auth/verify", () => {

  test("confirms the account and returns the new user with a session", async () => {
    await signUp("route.verify@calvin.edu");
    const response = await verify("route.verify@calvin.edu");

    expect(response.statusCode).toBe(200);
    expect(response.body.user).toMatchObject({
      email: "route.verify@calvin.edu",
      firstName: "Jane",
      lastName: "Doe",
      isVerified: true,
      deletionScheduledFor: null,
    });
    expect(Number.isInteger(response.body.user.id)).toBe(true);
    expect(response.body.session).toEqual({
      accessToken: expect.any(String),
      refreshToken: expect.any(String),
      expiresAt: expect.any(Number),
    });
  });

  test("returns 400 on the code field for a wrong code", async () => {
    await signUp("route.wrong@calvin.edu");
    const response = await verify("route.wrong@calvin.edu", "999999");

    expect(response.statusCode).toBe(400);
    expect(response.body.field).toBe("code");
  });

  test("gives each new account its own id", async () => {
    await signUp("route.first@calvin.edu");
    await signUp("route.second@calvin.edu");
    const first = await verify("route.first@calvin.edu");
    const second = await verify("route.second@calvin.edu");

    expect(first.body.user.id).not.toBe(second.body.user.id);
  });

  test("links a sample student's existing row instead of adding a new one", async () => {
    await signUp("Emma.K@calvin.edu");
    const response = await verify("emma.k@calvin.edu");

    expect(response.statusCode).toBe(200);
    expect(response.body.user).toMatchObject({ id: 1, firstName: "Emma" });
  });

});

describe("POST /api/auth/resend", () => {

  test("sends a new code to an unconfirmed account", async () => {
    await signUp("route.resend@calvin.edu");
    const response = await request(app).post("/api/auth/resend").send({ email: "route.resend@calvin.edu" });

    expect(response.statusCode).toBe(200);
    expect(response.body.message).toMatch(/new code/i);
  });

  test("returns 409 once the account is confirmed", async () => {
    await signUp("route.resent@calvin.edu");
    await verify("route.resent@calvin.edu");
    const response = await request(app).post("/api/auth/resend").send({ email: "route.resent@calvin.edu" });

    expect(response.statusCode).toBe(409);
  });

});

describe("POST /api/auth/login", () => {

  const logIn = (email, password = "correct horse") =>
    request(app).post("/api/auth/login").send({ email, password });

  test("logs in a confirmed account", async () => {
    await signUp("route.login@calvin.edu");
    await verify("route.login@calvin.edu");
    const response = await logIn("route.login@calvin.edu");

    expect(response.statusCode).toBe(200);
    expect(response.body.user.email).toBe("route.login@calvin.edu");
    expect(response.body.session.accessToken).toEqual(expect.any(String));
  });

  test("returns 401 for a wrong password", async () => {
    await signUp("route.badpass@calvin.edu");
    await verify("route.badpass@calvin.edu");
    const response = await logIn("route.badpass@calvin.edu", "wrong password");

    expect(response.statusCode).toBe(401);
    expect(response.body.error).toBe("Email or password is incorrect.");
  });

  test("returns 401 for an email with no account", async () => {
    const response = await logIn("nobody.here@calvin.edu");

    expect(response.statusCode).toBe(401);
  });

  test("returns 403 until the email is confirmed", async () => {
    await signUp("route.unconfirmed@calvin.edu");
    const response = await logIn("route.unconfirmed@calvin.edu");

    expect(response.statusCode).toBe(403);
    expect(response.body.field).toBe("code");
  });

});

describe("POST /api/auth/refresh", () => {

  test("returns a new session for a refresh token", async () => {
    await signUp("route.refresh@calvin.edu");
    const { body: verified } = await verify("route.refresh@calvin.edu");
    const response = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: verified.session.refreshToken });

    expect(response.statusCode).toBe(200);
    expect(response.body.user.id).toBe(verified.user.id);
  });

  test("returns 401 for an unknown refresh token", async () => {
    const response = await request(app).post("/api/auth/refresh").send({ refreshToken: "made-up" });

    expect(response.statusCode).toBe(401);
  });

});

describe("GET /api/users/me (token check)", () => {

  test("returns the student the token belongs to", async () => {
    await signUp("route.me@calvin.edu");
    const { body: verified } = await verify("route.me@calvin.edu");
    const response = await request(app)
      .get("/api/users/me")
      .set("Authorization", `Bearer ${verified.session.accessToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.body.id).toBe(verified.user.id);
  });

  test("returns 401 without a token", async () => {
    const response = await request(app).get("/api/users/me");

    expect(response.statusCode).toBe(401);
    expect(response.body.error).toMatch(/log in/i);
  });

  test("returns 401 for a forged token", async () => {
    const response = await request(app).get("/api/users/me").set("Authorization", "Bearer forged");

    expect(response.statusCode).toBe(401);
  });

});

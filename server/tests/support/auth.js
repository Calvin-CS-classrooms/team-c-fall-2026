// Test helper: gets an access token from the mock data layer by signing up
// and entering the mock sign-up code (or logging in, if already signed up).

const request = require("supertest");
const { MOCK_SIGNUP_CODE } = require("../../data/mock-repository");

const PASSWORD = "correct horse";

/**
 * Logs in as `email` and returns the user, the session, and an
 * Authorization header value ("Bearer <token>").
 */
async function logInAs(app, email, firstName = "Test") {
  await request(app).post("/api/auth/signup").send({ firstName, email, password: PASSWORD });
  let response = await request(app).post("/api/auth/verify").send({ email, code: MOCK_SIGNUP_CODE });
  if (response.statusCode !== 200) {
    response = await request(app).post("/api/auth/login").send({ email, password: PASSWORD });
  }
  const { user, session } = response.body;
  return { user, session, auth: `Bearer ${session.accessToken}` };
}

module.exports = { logInAs, PASSWORD };

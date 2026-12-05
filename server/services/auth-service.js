// Business logic for accounts: sign-up with an emailed code, log-in, and
// checking the access token sent with writes.
//
// Supabase Auth stores each password as a bcrypt hash and emails the sign-up
// code; this server never stores passwords. Each Supabase Auth account is
// linked to a row in the users table (users.authId), which is what ratings,
// favorites and suggestions point to. Supabase's error codes are turned into
// messages a student can act on.

const repository = require("../data");
const { AppError } = require("./errors");

const CALVIN_EMAIL = /^[a-z0-9._%+-]+@calvin\.edu$/;
const MIN_PASSWORD_LENGTH = 8;
// Supabase Auth hashes passwords with bcrypt, which ignores anything past 72 bytes.
const MAX_PASSWORD_LENGTH = 72;
const MAX_NAME_LENGTH = 50;
// Supabase sends 6-digit codes by default; projects can set up to 8.
const SIGNUP_CODE = /^\d{6,8}$/;

const RATE_LIMITED = [429, "Too many emails were sent recently. Please wait a few minutes and try again."];

const EMAIL_SEND_FAILED = [
  502,
  "We couldn't send the email. In Supabase, check Authentication -> Emails -> SMTP settings (sender address, username and app password).",
];

// Supabase Auth error codes -> what to tell the student.
const SUPABASE_ERRORS = {
  weak_password: [400, "That password is too weak. Try a longer one with a mix of letters and numbers.", "password"],
  over_email_send_rate_limit: RATE_LIMITED,
  over_request_rate_limit: RATE_LIMITED,
  // Supabase's built-in email service only sends to the project's own team members.
  email_address_not_authorized: [503, "Sign-up emails can't be sent to this address yet: the project needs a custom SMTP server set up in Supabase."],
  signup_disabled: [503, "New sign-ups are disabled right now."],
  otp_expired: [400, "That code is wrong or has expired. Check the latest email, or send a new code.", "code"],
  invalid_credentials: [401, "Email or password is incorrect.", "password"],
  email_not_confirmed: [403, "Please confirm your email with the code we sent before logging in.", "code"],
  email_already_confirmed: [409, "This email is already confirmed. Try logging in instead.", "email"],
  refresh_token_not_found: [401, "Your session has expired. Please log in again."],
  refresh_token_already_used: [401, "Your session has expired. Please log in again."],
  session_expired: [401, "Your session has expired. Please log in again."],
  session_not_found: [401, "Your session has expired. Please log in again."],
};

/** Runs a Supabase Auth call, turning its known error codes into AppErrors. */
async function withAuthErrors(call) {
  try {
    return await call();
  } catch (err) {
    const known = SUPABASE_ERRORS[err?.code];
    if (known) throw new AppError(...known);
    // Supabase answers 500 "Error sending confirmation email" (no specific
    // code) when its email server refuses, e.g. a wrong SMTP password.
    if (/error sending .*email/i.test(err?.message ?? "")) throw new AppError(...EMAIL_SEND_FAILED);
    throw err;
  }
}

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

/** Reads and checks the email field, which must be an @calvin.edu address. */
function readEmail(input) {
  const email = text(input?.email).toLowerCase();
  if (!CALVIN_EMAIL.test(email)) throw new AppError(400, "Please use your @calvin.edu email.", "email");
  return email;
}

/**
 * Finds the users row for a Supabase Auth account, creating it the first time.
 * A row that already has the same email (added before accounts were real) is
 * linked to the account rather than duplicated.
 */
async function userForAuthAccount(authUser) {
  const linked = await repository.getUserByAuthId(authUser.authId);
  if (linked) return linked;

  const sameEmail = await repository.getUserByEmail(authUser.email);
  if (sameEmail) return repository.updateUser(sameEmail.id, { authId: authUser.authId, isVerified: true });

  // Every column is given: the live table has no defaults for them.
  return repository.createUser({
    authId: authUser.authId,
    email: authUser.email,
    firstName: authUser.firstName || authUser.email.split("@")[0],
    lastName: authUser.lastName || null,
    createdAt: new Date().toISOString(),
    isVerified: true,
    isAnonymous: false,
    hasLocationAccess: false,
    numRatings: 0,
    allowsNotifications: false,
    deletionScheduledFor: null,
  });
}

/**
 * Creates an account and emails a sign-up code to confirm it.
 *
 * @param {{ firstName?: string, lastName?: string, email?: string, password?: string }} input
 * @returns {Promise<{ email: string }>} The normalized email the code was sent to.
 * @throws {AppError} 400 for invalid input, 409 if the email already has an
 *   account, and 429/503 for Supabase email limits or settings.
 */
async function createAccount(input) {
  const firstName = text(input?.firstName);
  const lastName = text(input?.lastName) || null;
  const password = typeof input?.password === "string" ? input.password : "";

  if (!firstName) throw new AppError(400, "Please enter your first name.", "firstName");
  if (firstName.length > MAX_NAME_LENGTH) {
    throw new AppError(400, `First name must be ${MAX_NAME_LENGTH} characters or fewer.`, "firstName");
  }
  const email = readEmail(input);
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`, "password");
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new AppError(400, `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`, "password");
  }

  const result = await withAuthErrors(() => repository.signUpAuthUser({ email, password, firstName, lastName }));
  if (result.alreadyRegistered) {
    throw new AppError(409, "An account with this email already exists. Try logging in instead.", "email");
  }
  return { email };
}

/**
 * Confirms an account with the emailed code and logs the student in.
 *
 * @param {{ email?: string, code?: string }} input
 * @returns {Promise<{ user: object, session: object }>}
 * @throws {AppError} 400 for a missing, wrong or expired code.
 */
async function verifyAccount(input) {
  const email = readEmail(input);
  const code = text(input?.code).replace(/\s+/g, "");
  if (!SIGNUP_CODE.test(code)) throw new AppError(400, "Enter the code from the email.", "code");

  const { authUser, session } = await withAuthErrors(() => repository.verifySignUpCode(email, code));
  const user = await userForAuthAccount(authUser);
  return { user, session };
}

/**
 * Emails a new sign-up code.
 *
 * @param {{ email?: string }} input
 * @returns {Promise<{ email: string }>}
 */
async function resendCode(input) {
  const email = readEmail(input);
  await withAuthErrors(() => repository.resendSignUpCode(email));
  return { email };
}

/**
 * Logs in with an email and password.
 *
 * @param {{ email?: string, password?: string }} input
 * @returns {Promise<{ user: object, session: object }>}
 * @throws {AppError} 401 for a wrong email or password, 403 if the email isn't
 *   confirmed yet.
 */
async function logIn(input) {
  const email = readEmail(input);
  const password = typeof input?.password === "string" ? input.password : "";
  if (!password) throw new AppError(400, "Please enter your password.", "password");

  const { authUser, session } = await withAuthErrors(() => repository.signInWithPassword(email, password));
  const user = await userForAuthAccount(authUser);
  return { user, session };
}

/**
 * Gives a new session for a refresh token, so the app stays logged in after
 * the access token expires (after an hour by default).
 *
 * @param {{ refreshToken?: string }} input
 * @returns {Promise<{ user: object, session: object }>}
 */
async function refresh(input) {
  const refreshToken = text(input?.refreshToken);
  if (!refreshToken) throw new AppError(401, "Your session has expired. Please log in again.");

  const { authUser, session } = await withAuthErrors(() => repository.refreshSession(refreshToken));
  const user = await userForAuthAccount(authUser);
  return { user, session };
}

/**
 * Finds the student an access token belongs to.
 *
 * @param {string} accessToken
 * @returns {Promise<object|null>} The users row, or null for a missing,
 *   forged or expired token.
 */
async function authenticate(accessToken) {
  if (!accessToken) return null;
  const authUser = await repository.getAuthUserFromToken(accessToken);
  if (!authUser) return null;
  return userForAuthAccount(authUser);
}

module.exports = { createAccount, verifyAccount, resendCode, logIn, refresh, authenticate };

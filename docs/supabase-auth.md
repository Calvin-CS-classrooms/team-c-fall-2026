# Supabase setup for accounts

Sign-up now creates real accounts in Supabase Auth. Supabase stores each password as a bcrypt hash and emails a code to confirm the student's Calvin email. Do these steps once for the project, in the [Supabase Dashboard](https://supabase.com/dashboard).

## 1. Run the database migration

SQL Editor -> New query, paste [`supabase/migrations/20261204_auth_and_anonymous_ratings.sql`](../supabase/migrations/20261204_auth_and_anonymous_ratings.sql), then **Run**. It adds:

- `users."authId"`: links each `users` row to its Supabase Auth account.
- `ratings."isAnonymous"`: saves the "post anonymously" choice with each rating.

It is safe to run more than once. Until it runs, sign-up and saving ratings fail with a "column does not exist" error.

## 2. Keep email confirmation on

Authentication -> Sign In / Providers -> Email: **Confirm email** must be on (it is by default). Without it, accounts are usable before the code is entered.

## 3. Send a code instead of a link

Authentication -> Emails -> Templates -> **Confirm signup**. Replace the body so it shows the code (`{{ .Token }}`) instead of the link:

- Subject: `Your Calvin Ratings code`
- Body:

  ```html
  <h2>Confirm your Calvin Ratings account</h2>
  <p>Enter this code in the app:</p>
  <p style="font-size:28px;font-weight:bold;letter-spacing:4px">{{ .Token }}</p>
  <p>It expires in 1 hour. If you didn't sign up, you can ignore this email.</p>
  ```

The code length (6 by default) and expiry are under Authentication -> Sign In / Providers -> Email (**Email OTP Length**, **Email OTP Expiration**). The app accepts 6 to 8 digits.

## 4. Email delivery (built-in for now)

Supabase's built-in email service only sends to addresses in the project's **team** (Organization -> Team), and only about 2 emails an hour. That's enough for the team to test. A student outside the team gets "Sign-up emails can't be sent to this address yet".

To let any Calvin student sign up, set up custom SMTP later: Authentication -> Emails -> SMTP Settings, with a provider such as Resend, SendGrid, Postmark or Amazon SES (they need a domain you control). Then raise the email rate limit under Authentication -> Rate Limits.

## 5. Server environment

`server/.env` needs `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (see `server/.env.example`). The server always uses Supabase; `USE_MOCK_DATA` only applies to the tests.

## Existing users rows

Rows already in `users` (sample students) have no `authId`. When someone signs up with one of those emails, their row is linked to the new account instead of a second row being added, so its ratings and favorites carry over.

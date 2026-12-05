// Account routes. HTTP only: the rules live in services/auth-service.js.
const express = require("express");
const router = express.Router();
const { createAccount, verifyAccount, resendCode, logIn, refresh } = require("../services/auth-service");
const { sendError } = require("../utils/send-error");

// Create an account and email a sign-up code.
// Body: { firstName, lastName?, email, password }
router.post("/signup", async (req, res) => {
  try {
    const { email } = await createAccount(req.body);
    res.status(201).json({ email, message: `We sent a code to ${email}. Enter it to finish creating your account.` });
  } catch (err) {
    sendError(res, err, "Something went wrong creating your account. Please try again.");
  }
});

// Confirm the account with the emailed code. Logs the student in.
// Body: { email, code } -> { user, session }
router.post("/verify", async (req, res) => {
  try {
    res.json(await verifyAccount(req.body));
  } catch (err) {
    sendError(res, err, "Something went wrong checking your code. Please try again.");
  }
});

// Email a new sign-up code. Body: { email }
router.post("/resend", async (req, res) => {
  try {
    const { email } = await resendCode(req.body);
    res.json({ email, message: `We sent a new code to ${email}.` });
  } catch (err) {
    sendError(res, err, "Something went wrong sending a new code. Please try again.");
  }
});

// Log in. Body: { email, password } -> { user, session }
router.post("/login", async (req, res) => {
  try {
    res.json(await logIn(req.body));
  } catch (err) {
    sendError(res, err, "Something went wrong logging in. Please try again.");
  }
});

// Swap a refresh token for a new session. Body: { refreshToken } -> { user, session }
router.post("/refresh", async (req, res) => {
  try {
    res.json(await refresh(req.body));
  } catch (err) {
    sendError(res, err, "Something went wrong. Please log in again.");
  }
});

module.exports = router;

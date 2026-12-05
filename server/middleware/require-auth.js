// Express middleware for routes that change data: the request must carry a
// valid access token ("Authorization: Bearer <token>"), from signing up or
// logging in. Sets req.user to the student's users row, so routes take the
// user id from the token and never from the request body.

const { authenticate } = require("../services/auth-service");

async function requireAuth(req, res, next) {
  const match = /^Bearer\s+(\S+)$/i.exec(req.get("authorization") ?? "");
  if (!match) {
    return res.status(401).json({ error: "Please log in first." });
  }

  try {
    const user = await authenticate(match[1]);
    if (!user) {
      return res.status(401).json({ error: "Your session has expired. Please log in again." });
    }
    req.user = user;
    next();
  } catch {
    res.status(500).json({ error: "Couldn't check your login. Please try again." });
  }
}

module.exports = { requireAuth };

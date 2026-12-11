const express = require("express");
const router = express.Router();
const { updateUser } = require("../services/campus-service");
const { parsePositiveInteger } = require("../utils/rating-validation");
const { requireAuth } = require("../middleware/require-auth");

// The account fields a student may change themselves. Email, verification,
// the rating count and the auth link are managed by the server.
const EDITABLE_FIELDS = {
  firstName: "string",
  lastName: "string",
  isAnonymous: "boolean",
  hasLocationAccess: "boolean",
  allowsNotifications: "boolean",
};

// The logged-in student's account
router.get("/me", requireAuth, (req, res) => {
  res.json(req.user);
});

// Update your own account fields (e.g. preferences)
router.patch("/:id", requireAuth, async (req, res) => {
  if (parsePositiveInteger(req.params.id) !== req.user.id) {
    return res.status(403).json({ error: "You can only change your own account." });
  }

  const changes = {};
  for (const [field, value] of Object.entries(req.body ?? {})) {
    const expected = EDITABLE_FIELDS[field];
    if (!expected) return res.status(400).json({ error: `${field} can't be changed` });
    if (typeof value !== expected && !(field === "lastName" && value === null)) {
      return res.status(400).json({ error: `${field} must be a ${expected}` });
    }
    if ((field === "firstName" || field === "lastName") && value !== null) {
      if (typeof value !== "string" || value.trim().length > 50) {
        return res.status(400).json({ error: `${field} must be 50 characters or fewer` });
      }
      if (field === "firstName" && !value.trim()) {
        return res.status(400).json({ error: "firstName is required" });
      }
    }
    if (field === "firstName" || field === "lastName") {
      changes[field] = typeof value === "string" ? value.trim() || null : value;
      if (field === "firstName") changes[field] = value.trim();
      continue;
    }
    changes[field] = value;
  }
  if (Object.keys(changes).length === 0) {
    return res.status(400).json({ error: "Nothing to change" });
  }

  try {
    const user = await updateUser(req.user.id, changes);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

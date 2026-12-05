const express = require("express");
const router = express.Router();
const {
  getFavoritesByUserId,
  createFavorite,
  deleteFavorite,
} = require("../services/campus-service");
const { parsePositiveInteger } = require("../utils/rating-validation");
const { requireAuth } = require("../middleware/require-auth");

/** Sends 403 and returns false unless :userId is the logged-in student. */
function isOwnAccount(req, res) {
  if (parsePositiveInteger(req.params.userId) !== req.user.id) {
    res.status(403).json({ error: "You can only change your own favorites." });
    return false;
  }
  return true;
}

// Get a user's favorites
router.get("/user/:userId", async (req, res) => {
  try {
    const favorites = await getFavoritesByUserId(req.params.userId);
    res.json(favorites);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Favorite a space. Body: { spaceId }; the student comes from the access token.
router.post("/", requireAuth, async (req, res) => {
  const spaceId = parsePositiveInteger(req.body?.spaceId);
  if (spaceId === null) {
    return res.status(400).json({ error: "spaceId must be a positive integer" });
  }

  try {
    const favorite = await createFavorite({ userId: req.user.id, spaceId, createdAt: new Date().toISOString() });
    res.status(201).json(favorite);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Remove one of your favorites
router.delete("/:userId/:spaceId", requireAuth, async (req, res) => {
  if (!isOwnAccount(req, res)) return;
  const spaceId = parsePositiveInteger(req.params.spaceId);
  if (spaceId === null) {
    return res.status(400).json({ error: "spaceId must be a positive integer" });
  }

  try {
    await deleteFavorite(req.user.id, spaceId);
    res.status(204).end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

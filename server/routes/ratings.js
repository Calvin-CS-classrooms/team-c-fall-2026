const express = require("express");
const router = express.Router();

const {
  getRatings,
  getRatingsBySpaceId,
  getRatingById,
  createRating,
  updateRating,
  deleteRating,
} = require("../services/campus-service");

const {
  parsePositiveInteger,
  validateRating,
} = require("../utils/rating-validation");

const { requireAuth } = require("../middleware/require-auth");

// Get all ratings
router.get("/", async (req, res) => {
  try {
    const ratings = await getRatings();
    res.json(ratings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get ratings for a space
router.get("/space/:spaceId", async (req, res) => {
  const spaceId = parsePositiveInteger(req.params.spaceId);

  if (spaceId === null) {
    return res.status(400).json({
      error: "spaceId must be a positive integer",
    });
  }

  try {
    const ratings = await getRatingsBySpaceId(spaceId);
    res.json(ratings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a rating for the logged-in student. The author is taken from the
// access token, not the body; the database fills in the id. An optional title
// headlines it in the live feed, and an optional visitedAt says it describes an
// earlier time today; without one, the rating is for now.
router.post("/", requireAuth, async (req, res) => {
  const { spaceId, numStars, crowdRating, perceivedNoise, description, isAnonymous, title, visitedAt } =
    req.body ?? {};
  const rating = {
    userId: req.user.id,
    spaceId,
    numStars,
    crowdRating,
    perceivedNoise,
    description,
    isAnonymous,
    title,
    visitedAt,
  };

  const validationError = validateRating(rating);
  if (validationError) {
    return res.status(400).json({
      error: validationError,
    });
  }

  try {
    const createdAt = new Date().toISOString();
    const created = await createRating({
      ...rating,
      description: description ?? "",
      isAnonymous: isAnonymous ?? false,
      title: title?.trim() || null,
      visitedAt: visitedAt ? new Date(visitedAt).toISOString() : createdAt,
      numUpvotes: 0,
      createdAt,
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * Loads rating :id for a change by its author. Sends 400/404/403 and returns
 * null when the id is bad, the rating doesn't exist, or it isn't theirs.
 */
async function findOwnRating(req, res) {
  const id = parsePositiveInteger(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "id must be a positive integer" });
    return null;
  }

  const rating = await getRatingById(id);
  if (!rating) {
    res.status(404).json({ error: "Rating not found" });
    return null;
  }
  if (rating.userId !== req.user.id) {
    res.status(403).json({ error: "You can only change your own ratings." });
    return null;
  }
  return rating;
}

// Change whether one of your ratings shows your name. Body: { isAnonymous }
router.patch("/:id", requireAuth, async (req, res) => {
  const { isAnonymous } = req.body ?? {};
  if (typeof isAnonymous !== "boolean") {
    return res.status(400).json({ error: "isAnonymous must be a boolean" });
  }

  try {
    const rating = await findOwnRating(req, res);
    if (!rating) return;
    res.json(await updateRating(rating.id, { isAnonymous }));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete one of your ratings
router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const rating = await findOwnRating(req, res);
    if (!rating) return;
    await deleteRating(rating.id);
    res.status(204).end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

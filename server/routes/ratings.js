const express = require("express");
const router = express.Router();
const {
  getRatings,
  getRatingsBySpaceId,
  createRating,
  deleteRating,
} = require("../services/campus-service");

const VALID_NOISE_LEVELS = ["whisper", "lowBuzz", "social", "loud"];

// Converts an incoming route parameter to a positive integer.
// Invalid IDs are rejected before reaching the service/database layer.
function parsePositiveInteger(value) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

// Validates incoming rating data so malformed client requests return
// 400 Bad Request instead of being treated as server/database failures.
function validateRating(rating) {
  const {
    userId,
    spaceId,
    numStars,
    crowdRating,
    perceivedNoise,
    description,
    isAnonymous,
  } = rating;

  if (!Number.isInteger(userId) || userId <= 0) {
    return "userId must be a positive integer";
  }

  if (!Number.isInteger(spaceId) || spaceId <= 0) {
    return "spaceId must be a positive integer";
  }

  if (!Number.isInteger(numStars) || numStars < 1 || numStars > 5) {
    return "numStars must be an integer between 1 and 5";
  }

  if (
    !Number.isInteger(crowdRating) ||
    crowdRating < 0 ||
    crowdRating > 100
  ) {
    return "crowdRating must be an integer between 0 and 100";
  }

  if (!VALID_NOISE_LEVELS.includes(perceivedNoise)) {
    return `perceivedNoise must be one of: ${VALID_NOISE_LEVELS.join(", ")}`;
  }

  if (description !== undefined && typeof description !== "string") {
    return "description must be a string";
  }

  if (isAnonymous !== undefined && typeof isAnonymous !== "boolean") {
    return "isAnonymous must be a boolean";
  }

  return null;
}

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

// Create a rating
router.post("/", async (req, res) => {
  const validationError = validateRating(req.body);

  if (validationError) {
    return res.status(400).json({
      error: validationError,
    });
  }

  try {
    const rating = await createRating(req.body);
    res.status(201).json(rating);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a rating
router.delete("/:id", async (req, res) => {
  const id = parsePositiveInteger(req.params.id);

  if (id === null) {
    return res.status(400).json({
      error: "id must be a positive integer",
    });
  }

  try {
    await deleteRating(id);
    res.status(204).end();
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

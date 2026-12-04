const express = require("express");
const router = express.Router();

const {
  getRatings,
  getRatingsBySpaceId,
  createRating,
  deleteRating,
} = require("../services/campus-service");

const {
  parsePositiveInteger,
  validateRating,
} = require("../utils/rating-validation");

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

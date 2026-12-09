const express = require("express");
const router = express.Router();

const {
  getRatings,
  getRatingsBySpaceId,
  getRatingById,
  createRating,
  updateRating,
  deleteRating,
  getRatingVotesByUserId,
  addRatingUpvote,
  removeRatingUpvote,
  setRatingVote,
} = require("../services/campus-service");

const {
  EDITABLE_FIELDS,
  parsePositiveInteger,
  validateRating,
  validateRatingChanges,
  validateVisitTimeChange,
} = require("../utils/rating-validation");

const { requireAuth } = require("../middleware/require-auth");
const { sendError } = require("../utils/send-error");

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

// Edit one of your ratings. Body: any of numStars, crowdRating, perceivedNoise,
// description, title, visitedAt and isAnonymous. The space can't change. A
// change to anything but isAnonymous stamps editedAt, which the app shows as
// "Edited". visitedAt can only move within the day before posting, and only
// while the rating is less than 24 hours old; null resets it to the posting time.
router.patch("/:id", requireAuth, async (req, res) => {
  const body = req.body ?? {};
  const validationError = validateRatingChanges(body);
  if (validationError) {
    return res.status(400).json({ error: validationError });
  }

  try {
    const rating = await findOwnRating(req, res);
    if (!rating) return;

    const changes = {};
    for (const field of EDITABLE_FIELDS) {
      if (field in body) changes[field] = body[field];
    }

    if ("visitedAt" in changes) {
      const timeError = validateVisitTimeChange(changes.visitedAt, rating);
      if (timeError) return res.status(400).json({ error: timeError });
      changes.visitedAt = changes.visitedAt === null
        ? rating.createdAt
        : new Date(changes.visitedAt).toISOString();
    }
    if ("title" in changes) changes.title = changes.title?.trim() || null;
    if ("description" in changes) changes.description = changes.description ?? "";

    if (Object.keys(changes).some((field) => field !== "isAnonymous")) {
      changes.editedAt = new Date().toISOString();
    }

    res.json(await updateRating(rating.id, changes));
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

/**
 * Parses :id for an upvote route, sending 400 and returning null when it is
 * not a positive integer.
 */
function parseRatingId(req, res) {
  const id = parsePositiveInteger(req.params.id);
  if (id === null) {
    res.status(400).json({ error: "id must be a positive integer" });
    return null;
  }
  return id;
}

// The rating ids the logged-in student has upvoted, so the app can show which
// ratings already have their vote. Returns [{ ratingId, userId, createdAt }].
router.get("/votes/mine", requireAuth, async (req, res) => {
  try {
    res.json(await getRatingVotesByUserId(req.user.id));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Upvote a rating. Any logged-in student may upvote any rating, including
// their own, but only once: a repeat gives 409. Returns the rating with its
// new numUpvotes.
router.post("/:id/upvote", requireAuth, async (req, res) => {
  const id = parseRatingId(req, res);
  if (id === null) return;

  try {
    res.json(await addRatingUpvote(id, req.user.id));
  } catch (err) {
    sendError(res, err, "Your upvote could not be saved. Please try again.");
  }
});

// Like (1), dislike (-1) or clear (0) your vote on a rating. Body: { vote }.
// One vote per student: liking a rating you disliked switches your vote.
// Returns the rating with its new numUpvotes (likes) and numDownvotes.
router.put("/:id/vote", requireAuth, async (req, res) => {
  const id = parseRatingId(req, res);
  if (id === null) return;

  try {
    res.json(await setRatingVote(id, req.user.id, req.body?.vote));
  } catch (err) {
    sendError(res, err, "Your vote could not be saved. Please try again.");
  }
});

// Remove your upvote from a rating. Returns the rating with its new
// numUpvotes; 409 when you hadn't upvoted it.
router.delete("/:id/upvote", requireAuth, async (req, res) => {
  const id = parseRatingId(req, res);
  if (id === null) return;

  try {
    res.json(await removeRatingUpvote(id, req.user.id));
  } catch (err) {
    sendError(res, err, "Your upvote could not be removed. Please try again.");
  }
});

module.exports = router;

const express = require("express");
const router = express.Router();
const { createSpotSuggestion, getSpotSuggestions, deleteSpotSuggestion } = require("../services/campus-service");
const { parsePositiveInteger } = require("../utils/rating-validation");
const { requireAuth } = require("../middleware/require-auth");
const { sendError } = require("../utils/send-error");

const SUGGESTION_TYPES = ["addition", "removal"];

// Every spot suggestion, newest first.
router.get("/", async (req, res) => {
  try {
    res.json(await getSpotSuggestions());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Suggest a space. Body: { locationId, name, description?, type };
// the student comes from the access token.
router.post("/", requireAuth, async (req, res) => {
  const { name, description, type } = req.body ?? {};
  const locationId = parsePositiveInteger(req.body?.locationId);

  if (locationId === null) {
    return res.status(400).json({ error: "locationId must be a positive integer" });
  }
  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ error: "name is required" });
  }
  if (description !== undefined && description !== null && typeof description !== "string") {
    return res.status(400).json({ error: "description must be a string" });
  }
  if (!SUGGESTION_TYPES.includes(type)) {
    return res.status(400).json({ error: `type must be one of: ${SUGGESTION_TYPES.join(", ")}` });
  }

  try {
    const suggestion = await createSpotSuggestion({
      userId: req.user.id,
      locationId,
      name: name.trim(),
      description: description ?? null,
      type,
      createdAt: new Date().toISOString(),
      numUpvotes: 0,
      status: "processed",
    });
    res.status(201).json(suggestion);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete one of your own suggestions.
router.delete("/:id", requireAuth, async (req, res) => {
  const id = parsePositiveInteger(req.params.id);
  if (id === null) {
    return res.status(400).json({ error: "id must be a positive integer" });
  }
  try {
    await deleteSpotSuggestion(id, req.user.id);
    res.status(204).end();
  } catch (err) {
    sendError(res, err, "Your suggestion could not be deleted. Please try again.");
  }
});

module.exports = router;

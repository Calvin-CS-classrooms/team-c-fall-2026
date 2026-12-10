// Comments on ratings. Every route needs a login: comments are shaped for the
// student asking (isMine, myVote), and only the author may edit or delete one.
const express = require("express");
const router = express.Router();

const { getComments, addComment, editComment, deleteComment, setCommentVote } = require("../services/campus-service");
const { parsePositiveInteger } = require("../utils/rating-validation");
const { requireAuth } = require("../middleware/require-auth");
const { sendError } = require("../utils/send-error");

/** Parses a positive integer route param, sending 400 and returning null when it isn't one. */
function parseId(req, res, name) {
  const id = parsePositiveInteger(req.params[name]);
  if (id === null) res.status(400).json({ error: `${name} must be a positive integer` });
  return id;
}

// A rating's comments, oldest first.
router.get("/ratings/:ratingId/comments", requireAuth, async (req, res) => {
  const ratingId = parseId(req, res, "ratingId");
  if (ratingId === null) return;
  try {
    res.json(await getComments(ratingId, req.user.id));
  } catch (err) {
    sendError(res, err, "Comments could not be loaded. Please try again.");
  }
});

// Comment on a rating. Body: { body, isAnonymous? }.
router.post("/ratings/:ratingId/comments", requireAuth, async (req, res) => {
  const ratingId = parseId(req, res, "ratingId");
  if (ratingId === null) return;
  try {
    res.status(201).json(await addComment(ratingId, req.user.id, req.body ?? {}));
  } catch (err) {
    sendError(res, err, "Your comment could not be posted. Please try again.");
  }
});

// Edit your comment. Body: { body?, isAnonymous? }.
router.patch("/comments/:id", requireAuth, async (req, res) => {
  const id = parseId(req, res, "id");
  if (id === null) return;
  try {
    res.json(await editComment(id, req.user.id, req.body ?? {}));
  } catch (err) {
    sendError(res, err, "Your comment could not be changed. Please try again.");
  }
});

// Delete your comment (it is hidden, not removed).
router.delete("/comments/:id", requireAuth, async (req, res) => {
  const id = parseId(req, res, "id");
  if (id === null) return;
  try {
    await deleteComment(id, req.user.id);
    res.status(204).end();
  } catch (err) {
    sendError(res, err, "Your comment could not be deleted. Please try again.");
  }
});

// Like (1), dislike (-1) or clear (0) your vote on a comment. Body: { vote }.
router.put("/comments/:id/vote", requireAuth, async (req, res) => {
  const id = parseId(req, res, "id");
  if (id === null) return;
  try {
    res.json(await setCommentVote(id, req.user.id, req.body?.vote));
  } catch (err) {
    sendError(res, err, "Your vote could not be saved. Please try again.");
  }
});

module.exports = router;

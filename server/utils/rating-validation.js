const VALID_NOISE_LEVELS = ["whisper", "lowBuzz", "social", "loud"];

// A rating's optional headline, shown in the live activity feed.
const MAX_TITLE_LENGTH = 60;
// A rating can describe an earlier time today; allow up to a day back so time
// zones never reject an early-morning visit.
const MAX_VISIT_AGE_MS = 24 * 60 * 60 * 1000;
// Phones' clocks drift a little; a visit time this far ahead still counts as now.
const CLOCK_SKEW_MS = 2 * 60 * 1000;

function parsePositiveInteger(value) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

// Checks for each field a student can set. Each returns an error message, or
// null when the value is fine. Optional fields accept undefined.
const FIELD_CHECKS = {
  numStars: (value) =>
    Number.isInteger(value) && value >= 1 && value <= 5 ? null : "numStars must be an integer between 1 and 5",
  crowdRating: (value) =>
    Number.isInteger(value) && value >= 0 && value <= 100
      ? null
      : "crowdRating must be an integer between 0 and 100",
  perceivedNoise: (value) =>
    VALID_NOISE_LEVELS.includes(value) ? null : `perceivedNoise must be one of: ${VALID_NOISE_LEVELS.join(", ")}`,
  description: (value) =>
    value === undefined || typeof value === "string" ? null : "description must be a string",
  isAnonymous: (value) =>
    value === undefined || typeof value === "boolean" ? null : "isAnonymous must be a boolean",
  title: (value) => {
    if (value === undefined || value === null) return null;
    if (typeof value !== "string") return "title must be a string";
    if (value.trim().length > MAX_TITLE_LENGTH) return `title must be at most ${MAX_TITLE_LENGTH} characters`;
    return null;
  },
  visitedAt: (value) => {
    if (value === undefined || value === null) return null;
    const time = typeof value === "string" ? Date.parse(value) : NaN;
    return Number.isNaN(time) ? "visitedAt must be an ISO date-time string" : null;
  },
};

/** The fields a student may change on their own rating. The space is fixed. */
const EDITABLE_FIELDS = Object.keys(FIELD_CHECKS);

function validateRating(rating, now = Date.now()) {
  const { userId, spaceId, visitedAt } = rating;

  if (!Number.isInteger(userId) || userId <= 0) {
    return "userId must be a positive integer";
  }

  if (!Number.isInteger(spaceId) || spaceId <= 0) {
    return "spaceId must be a positive integer";
  }

  for (const [field, check] of Object.entries(FIELD_CHECKS)) {
    const error = check(rating[field]);
    if (error) return error;
  }

  if (visitedAt !== undefined && visitedAt !== null) {
    const time = Date.parse(visitedAt);
    if (time > now + CLOCK_SKEW_MS) return "visitedAt can't be in the future";
    if (time < now - MAX_VISIT_AGE_MS) return "visitedAt must be within the last 24 hours";
  }

  return null;
}

/**
 * Checks an edit to a rating before we know whose it is: only editable fields,
 * at least one of them, each with a valid value. Returns an error or null.
 */
function validateRatingChanges(changes) {
  if (!changes || typeof changes !== "object") return "Send the fields to change";
  if ("spaceId" in changes) return "spaceId can't be changed. Delete the rating and rate the other space instead.";

  const fields = EDITABLE_FIELDS.filter((field) => field in changes);
  if (fields.length === 0) return `Send at least one of: ${EDITABLE_FIELDS.join(", ")}`;

  for (const field of fields) {
    const value = changes[field];
    // Optional fields may be cleared; the required ones may not.
    if (value === null && !["title", "visitedAt", "description"].includes(field)) {
      return FIELD_CHECKS[field](undefined) ?? `${field} can't be empty`;
    }
    const error = value === null ? null : FIELD_CHECKS[field](value);
    if (error) return error;
  }
  return null;
}

/**
 * Checks a new visit time for an existing rating. It must fall within the day
 * before the rating was posted (the same window as a new rating), and only
 * ratings posted in the last 24 hours can have their time moved.
 * Null resets the visit to the posting time. Returns an error or null.
 */
function validateVisitTimeChange(visitedAt, rating, now = Date.now()) {
  const postedAt = Date.parse(rating.createdAt);
  const current = rating.visitedAt ? Date.parse(rating.visitedAt) : postedAt;
  const next = visitedAt === null ? postedAt : Date.parse(visitedAt);
  if (next === current) return null;

  if (now - postedAt > MAX_VISIT_AGE_MS) {
    return "The visit time can't be changed more than 24 hours after posting";
  }
  if (next > postedAt + CLOCK_SKEW_MS) return "visitedAt can't be after the rating was posted";
  if (next < postedAt - MAX_VISIT_AGE_MS) return "visitedAt must be within 24 hours before the rating was posted";
  return null;
}

module.exports = {
  EDITABLE_FIELDS,
  MAX_TITLE_LENGTH,
  VALID_NOISE_LEVELS,
  parsePositiveInteger,
  validateRating,
  validateRatingChanges,
  validateVisitTimeChange,
};

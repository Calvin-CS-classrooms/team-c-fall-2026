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

function validateRating(rating, now = Date.now()) {
  const {
    userId,
    spaceId,
    numStars,
    crowdRating,
    perceivedNoise,
    description,
    isAnonymous,
    title,
    visitedAt,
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

  if (title !== undefined && title !== null) {
    if (typeof title !== "string") return "title must be a string";
    if (title.trim().length > MAX_TITLE_LENGTH) {
      return `title must be at most ${MAX_TITLE_LENGTH} characters`;
    }
  }

  if (visitedAt !== undefined && visitedAt !== null) {
    const time = typeof visitedAt === "string" ? Date.parse(visitedAt) : NaN;
    if (Number.isNaN(time)) return "visitedAt must be an ISO date-time string";
    if (time > now + CLOCK_SKEW_MS) return "visitedAt can't be in the future";
    if (time < now - MAX_VISIT_AGE_MS) return "visitedAt must be within the last 24 hours";
  }

  return null;
}

module.exports = {
  MAX_TITLE_LENGTH,
  VALID_NOISE_LEVELS,
  parsePositiveInteger,
  validateRating,
};

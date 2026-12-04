const VALID_NOISE_LEVELS = ["whisper", "lowBuzz", "social", "loud"];

function parsePositiveInteger(value) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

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

module.exports = {
  VALID_NOISE_LEVELS,
  parsePositiveInteger,
  validateRating,
};

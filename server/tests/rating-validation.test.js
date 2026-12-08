const {
  VALID_NOISE_LEVELS,
  parsePositiveInteger,
  validateRating,
  validateRatingChanges,
  validateVisitTimeChange,
} = require("../utils/rating-validation");

describe("parsePositiveInteger", () => {
  test("returns a positive integer when given a valid number string", () => {
    expect(parsePositiveInteger("5")).toBe(5);
  });

  test("returns a positive integer when given a valid number", () => {
    expect(parsePositiveInteger(12)).toBe(12);
  });

  test("returns null for zero", () => {
    expect(parsePositiveInteger(0)).toBeNull();
  });

  test("returns null for a negative number", () => {
    expect(parsePositiveInteger(-3)).toBeNull();
  });

  test("returns null for a non-numeric string", () => {
    expect(parsePositiveInteger("abc")).toBeNull();
  });

  test("returns null for a decimal value", () => {
    expect(parsePositiveInteger(2.5)).toBeNull();
  });
});

describe("validateRating", () => {
  const validRating = {
    userId: 1,
    spaceId: 6,
    numStars: 4,
    crowdRating: 50,
    perceivedNoise: "social",
    description: "Good place to study.",
    isAnonymous: false,
  };

  test("returns null for a valid rating", () => {
    expect(validateRating(validRating)).toBeNull();
  });

  describe("title and visitedAt", () => {
    const now = Date.parse("2026-12-07T15:00:00Z");

    test("accepts a short title and a visit time earlier today", () => {
      expect(
        validateRating({ ...validRating, title: "Quiet after lunch", visitedAt: "2026-12-07T09:30:00Z" }, now),
      ).toBeNull();
    });

    test("rejects a title that is not a string or is too long", () => {
      expect(validateRating({ ...validRating, title: 5 }, now)).toBe("title must be a string");
      expect(validateRating({ ...validRating, title: "x".repeat(61) }, now)).toBe(
        "title must be at most 60 characters",
      );
    });

    test("rejects a visit time that is not a date, in the future, or over a day old", () => {
      expect(validateRating({ ...validRating, visitedAt: "noon" }, now)).toBe(
        "visitedAt must be an ISO date-time string",
      );
      expect(validateRating({ ...validRating, visitedAt: "2026-12-07T16:00:00Z" }, now)).toBe(
        "visitedAt can't be in the future",
      );
      expect(validateRating({ ...validRating, visitedAt: "2026-12-06T14:00:00Z" }, now)).toBe(
        "visitedAt must be within the last 24 hours",
      );
    });

    test("allows a minute of clock drift", () => {
      expect(validateRating({ ...validRating, visitedAt: "2026-12-07T15:01:00Z" }, now)).toBeNull();
    });
  });

  test("rejects an invalid userId", () => {
    expect(
      validateRating({
        ...validRating,
        userId: 0,
      }),
    ).toBe("userId must be a positive integer");
  });

  test("rejects an invalid spaceId", () => {
    expect(
      validateRating({
        ...validRating,
        spaceId: -1,
      }),
    ).toBe("spaceId must be a positive integer");
  });

  test("rejects a star rating below 1", () => {
    expect(
      validateRating({
        ...validRating,
        numStars: 0,
      }),
    ).toBe("numStars must be an integer between 1 and 5");
  });

  test("rejects a star rating above 5", () => {
    expect(
      validateRating({
        ...validRating,
        numStars: 6,
      }),
    ).toBe("numStars must be an integer between 1 and 5");
  });

  test("rejects a non-integer star rating", () => {
    expect(
      validateRating({
        ...validRating,
        numStars: 4.5,
      }),
    ).toBe("numStars must be an integer between 1 and 5");
  });

  test("rejects a crowd rating below 0", () => {
    expect(
      validateRating({
        ...validRating,
        crowdRating: -1,
      }),
    ).toBe("crowdRating must be an integer between 0 and 100");
  });

  test("rejects a crowd rating above 100", () => {
    expect(
      validateRating({
        ...validRating,
        crowdRating: 101,
      }),
    ).toBe("crowdRating must be an integer between 0 and 100");
  });

  test("rejects a non-integer crowd rating", () => {
    expect(
      validateRating({
        ...validRating,
        crowdRating: 50.5,
      }),
    ).toBe("crowdRating must be an integer between 0 and 100");
  });

  test("accepts every supported noise level", () => {
    for (const noiseLevel of VALID_NOISE_LEVELS) {
      expect(
        validateRating({
          ...validRating,
          perceivedNoise: noiseLevel,
        }),
      ).toBeNull();
    }
  });

  test("rejects an unsupported noise level", () => {
    expect(
      validateRating({
        ...validRating,
        perceivedNoise: "extremelyLoud",
      }),
    ).toBe(
      "perceivedNoise must be one of: whisper, lowBuzz, social, loud",
    );
  });

  test("allows description to be omitted", () => {
    const rating = { ...validRating };
    delete rating.description;

    expect(validateRating(rating)).toBeNull();
  });

  test("rejects a non-string description", () => {
    expect(
      validateRating({
        ...validRating,
        description: 123,
      }),
    ).toBe("description must be a string");
  });

  test("allows isAnonymous to be omitted", () => {
    const rating = { ...validRating };
    delete rating.isAnonymous;

    expect(validateRating(rating)).toBeNull();
  });

  test("accepts isAnonymous when it is a boolean", () => {
    expect(
      validateRating({
        ...validRating,
        isAnonymous: true,
      }),
    ).toBeNull();

    expect(
      validateRating({
        ...validRating,
        isAnonymous: false,
      }),
    ).toBeNull();
  });

  test("rejects a non-boolean isAnonymous value", () => {
    expect(
      validateRating({
        ...validRating,
        isAnonymous: "yes",
      }),
    ).toBe("isAnonymous must be a boolean");
  });
});

describe("validateRatingChanges", () => {
  test("accepts any mix of editable fields", () => {
    expect(validateRatingChanges({ numStars: 2, title: "Got loud", perceivedNoise: "loud" })).toBeNull();
  });

  test("lets the optional fields be cleared with null", () => {
    expect(validateRatingChanges({ title: null, description: null, visitedAt: null })).toBeNull();
  });

  test("rejects an empty edit", () => {
    expect(validateRatingChanges({})).toMatch(/at least one of/);
  });

  test("rejects a change of space", () => {
    expect(validateRatingChanges({ spaceId: 3, numStars: 4 })).toMatch(/spaceId can't be changed/);
  });

  test("rejects bad values and clearing a required field", () => {
    expect(validateRatingChanges({ numStars: 9 })).toBe("numStars must be an integer between 1 and 5");
    expect(validateRatingChanges({ crowdRating: null })).toBe("crowdRating must be an integer between 0 and 100");
    expect(validateRatingChanges({ isAnonymous: "yes" })).toBe("isAnonymous must be a boolean");
  });
});

describe("validateVisitTimeChange", () => {
  const now = Date.parse("2026-12-07T18:00:00Z");
  const posted = { createdAt: "2026-12-07T15:00:00Z", visitedAt: "2026-12-07T15:00:00Z" };

  test("allows a time earlier than posting, within the day before it", () => {
    expect(validateVisitTimeChange("2026-12-07T12:30:00Z", posted, now)).toBeNull();
  });

  test("allows resetting the visit to the posting time with null", () => {
    expect(validateVisitTimeChange(null, { ...posted, visitedAt: "2026-12-07T12:00:00Z" }, now)).toBeNull();
  });

  test("rejects a time after the rating was posted", () => {
    expect(validateVisitTimeChange("2026-12-07T16:00:00Z", posted, now)).toBe(
      "visitedAt can't be after the rating was posted",
    );
  });

  test("rejects a time more than a day before posting", () => {
    expect(validateVisitTimeChange("2026-12-06T14:00:00Z", posted, now)).toMatch(/within 24 hours before/);
  });

  test("locks the time once the rating is more than a day old", () => {
    const later = Date.parse("2026-12-09T09:00:00Z");
    expect(validateVisitTimeChange("2026-12-07T14:00:00Z", posted, later)).toMatch(/can't be changed/);
    // Sending the time it already has is fine.
    expect(validateVisitTimeChange("2026-12-07T15:00:00Z", posted, later)).toBeNull();
  });
});

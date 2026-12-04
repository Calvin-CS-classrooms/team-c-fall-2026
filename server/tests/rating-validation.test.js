const {
  VALID_NOISE_LEVELS,
  parsePositiveInteger,
  validateRating,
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

// Tests the business logic layer (services/campus-service.js) in isolation.
//
// The data access layer (../data) is replaced with Jest mocks, so every test
// controls exactly which rows the "database" returns. Nothing here touches the
// bundled mock data or Supabase. Route-level behavior is covered separately in
// endpoints.test.js.

jest.mock("../data", () => ({
  getAllLocations: jest.fn(),
  getAllLocationHours: jest.fn(),
  getLocationById: jest.fn(),
  getAllSpaces: jest.fn(),
  getSpaceById: jest.fn(),
  getSpacesByLocationId: jest.fn(),
  getAllFloors: jest.fn(),
  getFloorsByLocationId: jest.fn(),
  getAllRatings: jest.fn(),
  getRatingsBySpaceId: jest.fn(),
  getAllFavorites: jest.fn(),
  getFavoritesByUserId: jest.fn(),
  getAllAmenities: jest.fn(),
  getAllCategories: jest.fn(),
  getAllNotifications: jest.fn(),
  getNotificationsByUserId: jest.fn(),
  getUserByEmail: jest.fn(),
  getUserNamesByIds: jest.fn(),
  updateUser: jest.fn(),
  createRating: jest.fn(),
  getRatingById: jest.fn(),
  updateRating: jest.fn(),
  deleteRating: jest.fn(),
  getRatingVotesByRatingId: jest.fn(),
  getRatingVotesByUserId: jest.fn(),
  createRatingVote: jest.fn(),
  deleteRatingVote: jest.fn(),
  createFavorite: jest.fn(),
  deleteFavorite: jest.fn(),
  createSpotSuggestion: jest.fn(),
}));

const repository = require("../data");
const service = require("../services/campus-service");

const HOUR = 60 * 60 * 1000;
const NOW = Date.parse("2026-11-12T12:00:00Z");

// Builds a rating row; `hoursAgo` sets createdAt relative to NOW.
function rating({ hoursAgo = 1, ...overrides } = {}) {
  return {
    id: 1,
    userId: 1,
    spaceId: 1,
    createdAt: new Date(NOW - hoursAgo * HOUR).toISOString(),
    numStars: 4,
    crowdRating: 50,
    perceivedNoise: "lowBuzz",
    description: "",
    numUpvotes: 0,
    ...overrides,
  };
}

function space(overrides = {}) {
  return { id: 1, locationId: 1, categoryId: 1, floorId: 1, name: "Space", noiseLevel: "lowBuzz", ...overrides };
}

beforeEach(() => {
  jest.resetAllMocks();
});

// --- Pure metric rules -----------------------------------------------------

describe("computeOverallRating", () => {

  test("is 0 when there are no ratings", () => {
    expect(service.computeOverallRating([])).toBe(0);
    expect(service.computeOverallRating(undefined)).toBe(0);
  });

  test("is the star count of a single rating", () => {
    expect(service.computeOverallRating([rating({ numStars: 3 })])).toBe(3);
  });

  test("averages the star ratings", () => {
    const ratings = [rating({ numStars: 5 }), rating({ numStars: 4 })];
    expect(service.computeOverallRating(ratings)).toBe(4.5);
  });

  test("rounds to one decimal place", () => {
    // (5 + 4 + 4) / 3 = 4.333...
    const ratings = [rating({ numStars: 5 }), rating({ numStars: 4 }), rating({ numStars: 4 })];
    expect(service.computeOverallRating(ratings)).toBe(4.3);
    // (5 + 5 + 4) / 3 = 4.666...
    const higher = [rating({ numStars: 5 }), rating({ numStars: 5 }), rating({ numStars: 4 })];
    expect(service.computeOverallRating(higher)).toBe(4.7);
  });

});

describe("computeCrowdRating", () => {

  test("is 0 when there are no ratings", () => {
    expect(service.computeCrowdRating([])).toBe(0);
  });

  test("uses the most recent rating, not the average", () => {
    const ratings = [
      rating({ hoursAgo: 5, crowdRating: 10 }),
      rating({ hoursAgo: 1, crowdRating: 80 }),
      rating({ hoursAgo: 3, crowdRating: 30 }),
    ];
    expect(service.computeCrowdRating(ratings)).toBe(80);
  });

  test("does not depend on the order rows come back in", () => {
    const newest = rating({ hoursAgo: 1, crowdRating: 80 });
    const oldest = rating({ hoursAgo: 9, crowdRating: 10 });
    expect(service.computeCrowdRating([newest, oldest])).toBe(80);
    expect(service.computeCrowdRating([oldest, newest])).toBe(80);
  });

  test("uses the time the rating describes, so a later post about earlier today doesn't win", () => {
    const aboutTwoHoursAgo = rating({
      hoursAgo: 0,
      crowdRating: 10,
      visitedAt: new Date(NOW - 2 * HOUR).toISOString(),
    });
    const aboutOneHourAgo = rating({ hoursAgo: 1, crowdRating: 80 });
    expect(service.computeCrowdRating([aboutTwoHoursAgo, aboutOneHourAgo])).toBe(80);
  });

});

describe("computeCurrentNoiseLevel", () => {

  test("is null when there are no ratings", () => {
    expect(service.computeCurrentNoiseLevel([])).toBeNull();
  });

  test("uses the perceived noise of the most recent rating", () => {
    const ratings = [
      rating({ hoursAgo: 2, perceivedNoise: "whisper" }),
      rating({ hoursAgo: 0.5, perceivedNoise: "loud" }),
    ];
    expect(service.computeCurrentNoiseLevel(ratings)).toBe("loud");
  });

});

// --- Spaces ----------------------------------------------------------------

describe("getSpaces", () => {

  test("adds metrics computed only from each space's own ratings", async () => {
    repository.getAllSpaces.mockResolvedValue([space({ id: 1 }), space({ id: 2 })]);
    repository.getAllRatings.mockResolvedValue([
      rating({ spaceId: 1, numStars: 5, crowdRating: 20, perceivedNoise: "whisper" }),
      rating({ spaceId: 1, numStars: 3, hoursAgo: 4 }),
      rating({ spaceId: 2, numStars: 1, crowdRating: 90, perceivedNoise: "loud" }),
    ]);

    const [first, second] = await service.getSpaces();

    expect(first).toMatchObject({ id: 1, overallRating: 4, crowdRating: 20, currentNoiseLevel: "whisper" });
    expect(second).toMatchObject({ id: 2, overallRating: 1, crowdRating: 90, currentNoiseLevel: "loud" });
  });

  test("gives a space with no ratings zeroed metrics", async () => {
    repository.getAllSpaces.mockResolvedValue([space({ id: 3 })]);
    repository.getAllRatings.mockResolvedValue([rating({ spaceId: 1 })]);

    const [result] = await service.getSpaces();

    expect(result).toMatchObject({ overallRating: 0, crowdRating: 0, currentNoiseLevel: null });
  });

  test("overrides stale metric values stored on the space row", async () => {
    repository.getAllSpaces.mockResolvedValue([space({ id: 1, overallRating: 1.2, crowdRating: 99 })]);
    repository.getAllRatings.mockResolvedValue([rating({ spaceId: 1, numStars: 5, crowdRating: 10 })]);

    const [result] = await service.getSpaces();

    expect(result.overallRating).toBe(5);
    expect(result.crowdRating).toBe(10);
  });

  test("keeps the original space fields", async () => {
    repository.getAllSpaces.mockResolvedValue([space({ id: 1, name: "Quiet Floor", floorId: 4 })]);
    repository.getAllRatings.mockResolvedValue([]);

    const [result] = await service.getSpaces();

    expect(result).toMatchObject({ id: 1, name: "Quiet Floor", floorId: 4, locationId: 1 });
  });

  test("returns an empty list when there are no spaces", async () => {
    repository.getAllSpaces.mockResolvedValue([]);
    repository.getAllRatings.mockResolvedValue([rating()]);

    await expect(service.getSpaces()).resolves.toEqual([]);
  });

  test("passes database errors up to the caller", async () => {
    repository.getAllSpaces.mockRejectedValue(new Error("connection refused"));
    repository.getAllRatings.mockResolvedValue([]);

    await expect(service.getSpaces()).rejects.toThrow("connection refused");
  });

});

describe("getSpaceById", () => {

  test("returns null and skips the ratings query for an unknown space", async () => {
    repository.getSpaceById.mockResolvedValue(null);

    await expect(service.getSpaceById(999)).resolves.toBeNull();
    expect(repository.getRatingsBySpaceId).not.toHaveBeenCalled();
  });

  test("loads only that space's ratings and adds metrics", async () => {
    repository.getSpaceById.mockResolvedValue(space({ id: 7 }));
    repository.getRatingsBySpaceId.mockResolvedValue([
      rating({ spaceId: 7, numStars: 2, hoursAgo: 3, crowdRating: 70 }),
      rating({ spaceId: 7, numStars: 4, hoursAgo: 1, crowdRating: 25, perceivedNoise: "social" }),
    ]);

    const result = await service.getSpaceById(7);

    expect(repository.getRatingsBySpaceId).toHaveBeenCalledWith(7);
    expect(result).toMatchObject({ id: 7, overallRating: 3, crowdRating: 25, currentNoiseLevel: "social" });
  });

});

describe("getSpacesByLocationId", () => {

  test("queries spaces for the location and enriches them", async () => {
    repository.getSpacesByLocationId.mockResolvedValue([space({ id: 4, locationId: 2 })]);
    repository.getAllRatings.mockResolvedValue([rating({ spaceId: 4, numStars: 5 })]);

    const result = await service.getSpacesByLocationId(2);

    expect(repository.getSpacesByLocationId).toHaveBeenCalledWith(2);
    expect(result).toEqual([expect.objectContaining({ id: 4, overallRating: 5 })]);
  });

  test("returns an empty list for a location with no spaces", async () => {
    repository.getSpacesByLocationId.mockResolvedValue([]);
    repository.getAllRatings.mockResolvedValue([]);

    await expect(service.getSpacesByLocationId(999)).resolves.toEqual([]);
  });

});

// --- Locations -------------------------------------------------------------

describe("getLocations", () => {

  test("nests each location's own floors and enriched spaces", async () => {
    repository.getAllLocations.mockResolvedValue([{ id: 1, name: "Library" }, { id: 2, name: "Gym" }]);
    repository.getAllFloors.mockResolvedValue([
      { id: 10, locationId: 1, name: "Floor 1" },
      { id: 20, locationId: 2, name: "Court" },
      { id: 11, locationId: 1, name: "Floor 2" },
    ]);
    repository.getAllSpaces.mockResolvedValue([space({ id: 100, locationId: 1 }), space({ id: 200, locationId: 2 })]);
    repository.getAllRatings.mockResolvedValue([rating({ spaceId: 200, numStars: 3 })]);

    const [library, gym] = await service.getLocations();

    expect(library.floors.map((floor) => floor.id)).toEqual([10, 11]);
    expect(library.spaces.map((s) => s.id)).toEqual([100]);
    expect(library.spaces[0].overallRating).toBe(0);
    expect(gym.floors.map((floor) => floor.id)).toEqual([20]);
    expect(gym.spaces[0].overallRating).toBe(3);
  });

  test("gives a location with no floors or spaces empty arrays", async () => {
    repository.getAllLocations.mockResolvedValue([{ id: 5, name: "Empty Hall" }]);
    repository.getAllFloors.mockResolvedValue([]);
    repository.getAllSpaces.mockResolvedValue([]);
    repository.getAllRatings.mockResolvedValue([]);

    const [location] = await service.getLocations();

    expect(location).toEqual({ id: 5, name: "Empty Hall", floors: [], spaces: [], weeklyHours: [] });
  });

  test("adds each building's opening periods, sorted, as HH:MM", async () => {
    repository.getAllLocations.mockResolvedValue([{ id: 1, name: "Gym" }, { id: 2, name: "Hall" }]);
    repository.getAllFloors.mockResolvedValue([]);
    repository.getAllSpaces.mockResolvedValue([]);
    repository.getAllRatings.mockResolvedValue([]);
    repository.getAllLocationHours.mockResolvedValue([
      { locationId: 1, dayOfWeek: 1, opensAt: "12:00:00", closesAt: "21:00:00" },
      { locationId: 1, dayOfWeek: 0, opensAt: "13:00:00", closesAt: "17:00:00" },
      { locationId: 1, dayOfWeek: 1, opensAt: "06:00:00", closesAt: "09:00:00" },
    ]);

    const [gym, hall] = await service.getLocations();

    expect(gym.weeklyHours).toEqual([
      { dayOfWeek: 0, opensAt: "13:00", closesAt: "17:00" },
      { dayOfWeek: 1, opensAt: "06:00", closesAt: "09:00" },
      { dayOfWeek: 1, opensAt: "12:00", closesAt: "21:00" },
    ]);
    expect(hall.weeklyHours).toEqual([]);
  });

  test("still returns the buildings when the hours can't be read", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    repository.getAllLocations.mockResolvedValue([{ id: 1, name: "Gym" }]);
    repository.getAllFloors.mockResolvedValue([]);
    repository.getAllSpaces.mockResolvedValue([]);
    repository.getAllRatings.mockResolvedValue([]);
    repository.getAllLocationHours.mockRejectedValue(new Error("relation does not exist"));

    const [gym] = await service.getLocations();

    expect(gym.weeklyHours).toEqual([]);
    warn.mockRestore();
  });

});

describe("getLocationById", () => {

  test("returns null and skips the follow-up queries for an unknown location", async () => {
    repository.getLocationById.mockResolvedValue(null);

    await expect(service.getLocationById(999)).resolves.toBeNull();
    expect(repository.getFloorsByLocationId).not.toHaveBeenCalled();
    expect(repository.getSpacesByLocationId).not.toHaveBeenCalled();
  });

  test("includes the location's floors and enriched spaces", async () => {
    repository.getLocationById.mockResolvedValue({ id: 1, name: "Library" });
    repository.getFloorsByLocationId.mockResolvedValue([{ id: 10, locationId: 1 }]);
    repository.getSpacesByLocationId.mockResolvedValue([space({ id: 100, locationId: 1 })]);
    repository.getAllRatings.mockResolvedValue([rating({ spaceId: 100, numStars: 4 })]);

    const location = await service.getLocationById(1);

    expect(repository.getFloorsByLocationId).toHaveBeenCalledWith(1);
    expect(location.floors).toEqual([{ id: 10, locationId: 1 }]);
    expect(location.spaces).toEqual([expect.objectContaining({ id: 100, overallRating: 4 })]);
  });

});

// --- Pass-through queries --------------------------------------------------

describe("pass-through queries", () => {

  test.each([
    ["getFavoritesByUserId", "getFavoritesByUserId", [1]],
    ["getAmenities", "getAllAmenities", []],
    ["getCategories", "getAllCategories", []],
    ["getNotificationsByUserId", "getNotificationsByUserId", [2]],
    ["getUserByEmail", "getUserByEmail", ["emma.k@calvin.edu"]],
  ])("%s returns the rows from repository.%s", async (serviceFn, repoFn, args) => {
    const rows = [{ id: 1 }, { id: 2 }];
    repository[repoFn].mockResolvedValue(rows);

    await expect(service[serviceFn](...args)).resolves.toBe(rows);
    expect(repository[repoFn]).toHaveBeenCalledWith(...args);
  });

});

describe("ratings with author names", () => {

  test.each([
    ["getRatings", "getAllRatings", []],
    ["getRatingsBySpaceId", "getRatingsBySpaceId", [6]],
  ])("%s adds first name and last initial, and hides anonymous authors", async (serviceFn, repoFn, args) => {
    repository[repoFn].mockResolvedValue([
      { id: 1, userId: 5, isAnonymous: false },
      { id: 2, userId: 6, isAnonymous: true },
      { id: 3, userId: 7, isAnonymous: false },
      { id: 4, userId: null, isAnonymous: false },
    ]);
    repository.getUserNamesByIds.mockResolvedValue([
      { id: 5, firstName: "Noah", lastName: "de Vries" },
      { id: 7, firstName: "Ezer", lastName: null },
    ]);

    const ratings = await service[serviceFn](...args);

    expect(repository[repoFn]).toHaveBeenCalledWith(...args);
    expect(repository.getUserNamesByIds).toHaveBeenCalledWith([5, 7]);
    expect(ratings.map((rating) => rating.authorName)).toEqual(["Noah D.", null, "Ezer", null]);
  });

  test("skips the users lookup when every rating is anonymous", async () => {
    repository.getAllRatings.mockResolvedValue([{ id: 1, userId: 5, isAnonymous: true }]);

    await expect(service.getRatings()).resolves.toEqual([{ id: 1, userId: 5, isAnonymous: true, authorName: null }]);
    expect(repository.getUserNamesByIds).not.toHaveBeenCalled();
  });

});

describe("getUserByEmail", () => {

  test("returns null when no user has that email, so login can say so", async () => {
    repository.getUserByEmail.mockResolvedValue(null);

    await expect(service.getUserByEmail("nobody@calvin.edu")).resolves.toBeNull();
  });

});

describe("write operations", () => {

  const newRating = { userId: 1, spaceId: 6, numStars: 5, crowdRating: 20, perceivedNoise: "whisper", description: "" };
  const favorite = { userId: 1, spaceId: 6 };
  const suggestion = { userId: 1, locationId: 2, name: "Quiet Nook", description: "Corner seats", type: "addition" };

  test.each([
    ["createRating", [newRating], { id: 9, ...newRating }],
    ["createFavorite", [favorite], { ...favorite, createdAt: "2026-11-19T12:00:00.000Z" }],
    ["createSpotSuggestion", [suggestion], { id: 3, ...suggestion }],
    ["updateUser", [1, { allowsNotifications: true }], { id: 1, allowsNotifications: true }],
  ])("%s saves through the data layer and returns the saved row", async (fn, args, saved) => {
    repository[fn].mockResolvedValue(saved);

    await expect(service[fn](...args)).resolves.toBe(saved);
    expect(repository[fn]).toHaveBeenCalledWith(...args);
  });

  test.each([
    ["deleteRating", [9]],
    ["deleteFavorite", [1, 6]],
  ])("%s deletes through the data layer", async (fn, args) => {
    repository[fn].mockResolvedValue(undefined);

    await expect(service[fn](...args)).resolves.toBeUndefined();
    expect(repository[fn]).toHaveBeenCalledWith(...args);
  });

  test.each([
    ["createRating", [newRating]],
    ["deleteRating", [9]],
    ["createFavorite", [favorite]],
    ["deleteFavorite", [1, 6]],
    ["createSpotSuggestion", [suggestion]],
    ["updateUser", [1, { allowsNotifications: true }]],
  ])("%s passes database errors up to the route", async (fn, args) => {
    repository[fn].mockRejectedValue(new Error("insert or delete failed"));

    await expect(service[fn](...args)).rejects.toThrow("insert or delete failed");
  });

});

describe("rating upvotes", () => {

  const rating = { id: 9, userId: 1, spaceId: 6, numUpvotes: 0 };

  test("adds a vote row and recounts the rating's upvotes", async () => {
    repository.getRatingById.mockResolvedValue(rating);
    repository.createRatingVote.mockResolvedValue({ vote: { ratingId: 9, userId: 2 }, duplicate: false });
    repository.getRatingVotesByRatingId.mockResolvedValue([{ ratingId: 9, userId: 2 }]);
    repository.updateRating.mockResolvedValue({ ...rating, numUpvotes: 1 });

    const result = await service.addRatingUpvote(9, 2);

    expect(repository.createRatingVote).toHaveBeenCalledWith(
      expect.objectContaining({ ratingId: 9, userId: 2 }),
    );
    expect(repository.updateRating).toHaveBeenCalledWith(9, { numUpvotes: 1, numDownvotes: 0 });
    expect(result.numUpvotes).toBe(1);
  });

  test("lets a student upvote their own rating", async () => {
    repository.getRatingById.mockResolvedValue(rating);
    repository.createRatingVote.mockResolvedValue({ vote: { ratingId: 9, userId: 1 }, duplicate: false });
    repository.getRatingVotesByRatingId.mockResolvedValue([{ ratingId: 9, userId: 1 }]);
    repository.updateRating.mockResolvedValue({ ...rating, numUpvotes: 1 });

    await expect(service.addRatingUpvote(9, 1)).resolves.toMatchObject({ numUpvotes: 1 });
  });

  test("refuses a second upvote from the same student with 409", async () => {
    repository.getRatingById.mockResolvedValue(rating);
    repository.createRatingVote.mockResolvedValue({ vote: null, duplicate: true });

    await expect(service.addRatingUpvote(9, 2)).rejects.toMatchObject({
      name: "AppError",
      status: 409,
    });
    expect(repository.updateRating).not.toHaveBeenCalled();
  });

  test("returns 404 for an unknown rating", async () => {
    repository.getRatingById.mockResolvedValue(null);

    await expect(service.addRatingUpvote(999, 2)).rejects.toMatchObject({ status: 404 });
    expect(repository.createRatingVote).not.toHaveBeenCalled();
  });

  test("removes a vote row and recounts the rating's upvotes", async () => {
    repository.getRatingById.mockResolvedValue({ ...rating, numUpvotes: 1 });
    repository.deleteRatingVote.mockResolvedValue(1);
    repository.getRatingVotesByRatingId.mockResolvedValue([]);
    repository.updateRating.mockResolvedValue({ ...rating, numUpvotes: 0 });

    const result = await service.removeRatingUpvote(9, 2);

    expect(repository.deleteRatingVote).toHaveBeenCalledWith(9, 2);
    expect(repository.updateRating).toHaveBeenCalledWith(9, { numUpvotes: 0, numDownvotes: 0 });
    expect(result.numUpvotes).toBe(0);
  });

  test("refuses to remove an upvote that isn't there with 409", async () => {
    repository.getRatingById.mockResolvedValue(rating);
    repository.deleteRatingVote.mockResolvedValue(0);

    await expect(service.removeRatingUpvote(9, 2)).rejects.toMatchObject({ status: 409 });
    expect(repository.updateRating).not.toHaveBeenCalled();
  });

  test("returns 404 when removing an upvote from an unknown rating", async () => {
    repository.getRatingById.mockResolvedValue(null);

    await expect(service.removeRatingUpvote(999, 2)).rejects.toMatchObject({ status: 404 });
    expect(repository.deleteRatingVote).not.toHaveBeenCalled();
  });

  test("getRatingVotesByUserId returns the student's vote rows", async () => {
    const rows = [{ ratingId: 9, userId: 2 }];
    repository.getRatingVotesByUserId.mockResolvedValue(rows);

    await expect(service.getRatingVotesByUserId(2)).resolves.toBe(rows);
    expect(repository.getRatingVotesByUserId).toHaveBeenCalledWith(2);
  });

});

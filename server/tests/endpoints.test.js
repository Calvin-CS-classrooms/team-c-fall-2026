// Tests the REST endpoints for spaces, ratings, favorites, reference data,
// and notifications, including edge cases (empty results, 404s, derived metrics).

const request = require("supertest");
const app = require("../app");
const mockSpaces = require("../data-mock/spaces");
const mockRatings = require("../data-mock/ratings");
const mockAmenities = require("../data-mock/amenities");
const mockCategories = require("../data-mock/categories");
const { logInAs } = require("./support/auth");

describe("Spaces API", () => {

  test("GET all spaces returns every space", async () => {
    const response = await request(app).get("/api/spaces");

    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(mockSpaces.length);
  });

  test("GET all spaces enriches each space with derived metrics", async () => {
    const response = await request(app).get("/api/spaces");

    for (const space of response.body) {
      expect(space).toHaveProperty("overallRating");
      expect(space).toHaveProperty("crowdRating");
      expect(space).toHaveProperty("currentNoiseLevel");
    }
  });

  test("GET a space by id returns the space with derived metrics", async () => {
    const response = await request(app).get("/api/spaces/6");

    expect(response.statusCode).toBe(200);
    expect(response.body.id).toBe(6);
    expect(response.body.name).toBe("Van Reken Quiet Floor");
    // Space 6 has one rating (id 1): 5 stars, crowd 15, whisper.
    expect(response.body.overallRating).toBe(5);
    expect(response.body.crowdRating).toBe(15);
    expect(response.body.currentNoiseLevel).toBe("whisper");
  });

  test("GET a space with no ratings has zeroed derived metrics", async () => {
    const response = await request(app).get("/api/spaces/1");

    expect(response.statusCode).toBe(200);
    expect(response.body.overallRating).toBe(0);
    expect(response.body.crowdRating).toBe(0);
    expect(response.body.currentNoiseLevel).toBeNull();
  });

  test("GET spaces by location returns only that location's spaces", async () => {
    const response = await request(app).get("/api/spaces/location/1");

    expect(response.statusCode).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);
    for (const space of response.body) {
      expect(space.locationId).toBe(1);
    }
  });

  test("GET spaces by unknown location returns an empty array", async () => {
    const response = await request(app).get("/api/spaces/location/999");

    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual([]);
  });

  test("GET an unknown space returns 404", async () => {
    const response = await request(app).get("/api/spaces/999");

    expect(response.statusCode).toBe(404);
    expect(response.body.error).toBe("Space not found");
  });

  test("GET a non-numeric space id returns 404", async () => {
    const response = await request(app).get("/api/spaces/abc");

    expect(response.statusCode).toBe(404);
  });

});

describe("Ratings API", () => {

  // Writes need an access token; sign up a student once for this block.
  let auth;
  beforeAll(async () => {
    ({ auth } = await logInAs(app, "ratings.tester@calvin.edu"));
  });

  test("GET all ratings returns every rating", async () => {
    const response = await request(app).get("/api/ratings");

    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(mockRatings.length);
  });

  test("GET ratings by space returns only that space's ratings", async () => {
    const response = await request(app).get("/api/ratings/space/6");

    expect(response.statusCode).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);

    for (const rating of response.body) {
      expect(rating.spaceId).toBe(6);
    }
  });

  test("GET ratings by space with no ratings returns an empty array", async () => {
    const response = await request(app).get("/api/ratings/space/1");

    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual([]);
  });

  test("GET ratings with a non-numeric space id returns 400", async () => {
    const response = await request(app).get("/api/ratings/space/abc");

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toBe(
      "spaceId must be a positive integer",
    );
  });

  test("POST rating with stars outside 1-5 returns 400", async () => {
    const response = await request(app)
      .post("/api/ratings")
      .set("Authorization", auth)
      .send({
        userId: 1,
        spaceId: 6,
        numStars: 8,
        crowdRating: 50,
        perceivedNoise: "social",
        description: "Test rating",
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toBe(
      "numStars must be an integer between 1 and 5",
    );
  });

  test("POST rating with invalid crowd rating returns 400", async () => {
    const response = await request(app)
      .post("/api/ratings")
      .set("Authorization", auth)
      .send({
        userId: 1,
        spaceId: 6,
        numStars: 4,
        crowdRating: 120,
        perceivedNoise: "social",
        description: "Test rating",
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toBe(
      "crowdRating must be an integer between 0 and 100",
    );
  });

  test("POST rating with invalid noise level returns 400", async () => {
    const response = await request(app)
      .post("/api/ratings")
      .set("Authorization", auth)
      .send({
        userId: 1,
        spaceId: 6,
        numStars: 4,
        crowdRating: 50,
        perceivedNoise: "extremelyLoud",
        description: "Test rating",
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toContain(
      "perceivedNoise must be one of",
    );
  });

  test("POST rating with invalid space id returns 400", async () => {
    const response = await request(app)
      .post("/api/ratings")
      .set("Authorization", auth)
      .send({
        userId: 1,
        spaceId: -2,
        numStars: 4,
        crowdRating: 50,
        perceivedNoise: "social",
        description: "Test rating",
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toBe(
      "spaceId must be a positive integer",
    );
  });

  test("POST rating with invalid description type returns 400", async () => {
    const response = await request(app)
      .post("/api/ratings")
      .set("Authorization", auth)
      .send({
        userId: 1,
        spaceId: 6,
        numStars: 4,
        crowdRating: 50,
        perceivedNoise: "social",
        description: 123,
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toBe(
      "description must be a string",
    );
  });

  test("POST rating with invalid anonymous flag returns 400", async () => {
    const response = await request(app)
      .post("/api/ratings")
      .set("Authorization", auth)
      .send({
        userId: 1,
        spaceId: 6,
        numStars: 4,
        crowdRating: 50,
        perceivedNoise: "social",
        description: "Test rating",
        isAnonymous: "yes",
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toBe(
      "isAnonymous must be a boolean",
    );
  });

  test("DELETE rating with a non-numeric id returns 400", async () => {
    const response = await request(app).delete("/api/ratings/abc").set("Authorization", auth);

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toBe(
      "id must be a positive integer",
    );
  });

});

describe("Favorites API", () => {

  test("GET favorites by user returns only that user's favorites", async () => {
    const response = await request(app).get("/api/favorites/user/1");

    expect(response.statusCode).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);

    for (const favorite of response.body) {
      expect(favorite.userId).toBe(1);
    }
  });

  test("GET favorites by user with no favorites returns an empty array", async () => {
    const response = await request(app).get("/api/favorites/user/999");

    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual([]);
  });

});

describe("Reference API", () => {

  test("GET amenities returns every amenity", async () => {
    const response = await request(app).get("/api/reference/amenities");

    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(mockAmenities.length);
  });

  test("GET categories returns every category", async () => {
    const response = await request(app).get("/api/reference/categories");

    expect(response.statusCode).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(mockCategories.length);
  });

});

describe("Notifications API", () => {

  test("GET notifications by user returns only that user's notifications", async () => {
    const response = await request(app).get("/api/notifications/user/1");

    expect(response.statusCode).toBe(200);
    expect(response.body.length).toBeGreaterThan(0);

    for (const notification of response.body) {
      expect(notification.userId).toBe(1);
    }
  });

  test("GET notifications by user with none returns an empty array", async () => {
    const response = await request(app).get("/api/notifications/user/999");

    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual([]);
  });

});

describe("Users API", () => {

  test("PATCH your own account updates the given fields", async () => {
    // emma.k@calvin.edu is mock user 1, so signing up links to that row.
    const { auth } = await logInAs(app, "emma.k@calvin.edu", "Emma");
    const response = await request(app)
      .patch("/api/users/1")
      .set("Authorization", auth)
      .send({ allowsNotifications: true });

    expect(response.statusCode).toBe(200);
    expect(response.body.id).toBe(1);
    expect(response.body.allowsNotifications).toBe(true);
  });

  test("PATCH updates a student's display name", async () => {
    const { auth } = await logInAs(app, "emma.k@calvin.edu", "Emma");
    const response = await request(app)
      .patch("/api/users/1")
      .set("Authorization", auth)
      .send({ firstName: "  Alexandra  ", lastName: "  Kuipers  " });

    expect(response.statusCode).toBe(200);
    expect(response.body.firstName).toBe("Alexandra");
    expect(response.body.lastName).toBe("Kuipers");
  });

  test("PATCH rejects an empty display-name first name", async () => {
    const { auth } = await logInAs(app, "emma.k@calvin.edu", "Emma");
    const response = await request(app)
      .patch("/api/users/1")
      .set("Authorization", auth)
      .send({ firstName: "   " });

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toBe("firstName is required");
  });

  test("GET user by email is no longer available", async () => {
    const response = await request(app).get("/api/users/by-email/emma.k@calvin.edu");

    expect(response.statusCode).toBe(404);
  });

});

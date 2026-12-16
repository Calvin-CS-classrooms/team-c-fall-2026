// Tests that every write needs an access token, takes the student from the
// token (never the body), and only changes the student's own data. Runs
// against the mock data layer (USE_MOCK_DATA=true in jest.setup.js).

const request = require("supertest");
const app = require("../app");
const { logInAs } = require("./support/auth");

const rating = { spaceId: 6, numStars: 4, crowdRating: 40, perceivedNoise: "lowBuzz", description: "Nice" };

let alice;
let bob;

beforeAll(async () => {
  alice = await logInAs(app, "alice.writes@calvin.edu", "Alice");
  bob = await logInAs(app, "bob.writes@calvin.edu", "Bob");
});

describe("without a token", () => {

  test.each([
    ["POST /api/ratings", (r) => r.post("/api/ratings").send(rating)],
    ["PATCH /api/ratings/1", (r) => r.patch("/api/ratings/1").send({ isAnonymous: true })],
    ["DELETE /api/ratings/1", (r) => r.delete("/api/ratings/1")],
    ["POST /api/ratings/1/upvote", (r) => r.post("/api/ratings/1/upvote")],
    ["DELETE /api/ratings/1/upvote", (r) => r.delete("/api/ratings/1/upvote")],
    ["GET /api/ratings/votes/mine", (r) => r.get("/api/ratings/votes/mine")],
    ["POST /api/favorites", (r) => r.post("/api/favorites").send({ spaceId: 6 })],
    ["DELETE /api/favorites/1/6", (r) => r.delete("/api/favorites/1/6")],
    ["POST /api/suggestions", (r) => r.post("/api/suggestions").send({ locationId: 1, name: "Nook", type: "addition" })],
    ["DELETE /api/suggestions/1", (r) => r.delete("/api/suggestions/1")],
    ["PATCH /api/users/1", (r) => r.patch("/api/users/1").send({ allowsNotifications: true })],
  ])("%s returns 401", async (_label, send) => {
    const response = await send(request(app));

    expect(response.statusCode).toBe(401);
    expect(response.body.error).toMatch(/log in/i);
  });

  test("a forged token returns 401", async () => {
    const response = await request(app).post("/api/ratings").set("Authorization", "Bearer forged").send(rating);

    expect(response.statusCode).toBe(401);
  });

});

describe("ratings", () => {

  test("POST saves the rating for the token's student, ignoring any userId in the body", async () => {
    const response = await request(app)
      .post("/api/ratings")
      .set("Authorization", alice.auth)
      .send({ ...rating, userId: 1, isAnonymous: true });

    expect(response.statusCode).toBe(201);
    expect(response.body).toMatchObject({
      ...rating,
      userId: alice.user.id,
      isAnonymous: true,
      numUpvotes: 0,
      createdAt: expect.any(String),
    });
  });

  test("POST saves isAnonymous as false when it isn't given", async () => {
    const response = await request(app).post("/api/ratings").set("Authorization", alice.auth).send(rating);

    expect(response.body.isAnonymous).toBe(false);
  });

  test("POST saves a trimmed title, and a rating without a time is for now", async () => {
    const response = await request(app)
      .post("/api/ratings")
      .set("Authorization", alice.auth)
      .send({ ...rating, title: "  Quiet after lunch  " });

    expect(response.statusCode).toBe(201);
    expect(response.body.title).toBe("Quiet after lunch");
    expect(response.body.visitedAt).toBe(response.body.createdAt);
  });

  test("POST saves an earlier visit time and a blank title as null", async () => {
    const visitedAt = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    const response = await request(app)
      .post("/api/ratings")
      .set("Authorization", alice.auth)
      .send({ ...rating, title: "   ", visitedAt });

    expect(response.statusCode).toBe(201);
    expect(response.body.title).toBeNull();
    expect(response.body.visitedAt).toBe(visitedAt);
  });

  test("POST rejects a visit time in the future", async () => {
    const visitedAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const response = await request(app)
      .post("/api/ratings")
      .set("Authorization", alice.auth)
      .send({ ...rating, visitedAt });

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toBe("visitedAt can't be in the future");
  });

  test("PATCH lets the author change isAnonymous", async () => {
    const { body: created } = await request(app).post("/api/ratings").set("Authorization", alice.auth).send(rating);
    const response = await request(app)
      .patch(`/api/ratings/${created.id}`)
      .set("Authorization", alice.auth)
      .send({ isAnonymous: true });

    expect(response.statusCode).toBe(200);
    expect(response.body.isAnonymous).toBe(true);
  });

  test("PATCH edits the content and marks the rating edited", async () => {
    const { body: created } = await request(app).post("/api/ratings").set("Authorization", alice.auth).send(rating);
    const visitedAt = new Date(Date.parse(created.createdAt) - 60 * 60 * 1000).toISOString();
    const response = await request(app)
      .patch(`/api/ratings/${created.id}`)
      .set("Authorization", alice.auth)
      .send({ numStars: 2, crowdRating: 90, perceivedNoise: "loud", title: "  Packed  ", description: null, visitedAt });

    expect(response.statusCode).toBe(200);
    expect(response.body).toMatchObject({
      id: created.id,
      spaceId: rating.spaceId,
      numStars: 2,
      crowdRating: 90,
      perceivedNoise: "loud",
      title: "Packed",
      description: "",
      visitedAt,
      editedAt: expect.any(String),
    });
  });

  test("PATCH of only isAnonymous doesn't mark the rating edited", async () => {
    const { body: created } = await request(app).post("/api/ratings").set("Authorization", alice.auth).send(rating);
    const response = await request(app)
      .patch(`/api/ratings/${created.id}`)
      .set("Authorization", alice.auth)
      .send({ isAnonymous: true });

    expect(response.body.editedAt).toBeUndefined();
  });

  test("PATCH rejects moving the visit after the posting time", async () => {
    const { body: created } = await request(app).post("/api/ratings").set("Authorization", alice.auth).send(rating);
    const response = await request(app)
      .patch(`/api/ratings/${created.id}`)
      .set("Authorization", alice.auth)
      .send({ visitedAt: new Date(Date.parse(created.createdAt) + 60 * 60 * 1000).toISOString() });

    expect(response.statusCode).toBe(400);
    expect(response.body.error).toBe("visitedAt can't be after the rating was posted");
  });

  test("PATCH can't move a rating to another space", async () => {
    const response = await request(app)
      .patch("/api/ratings/1")
      .set("Authorization", alice.auth)
      .send({ spaceId: 3 });

    expect(response.statusCode).toBe(400);
  });

  test("PATCH rejects a non-boolean isAnonymous", async () => {
    const response = await request(app)
      .patch("/api/ratings/1")
      .set("Authorization", alice.auth)
      .send({ isAnonymous: "yes" });

    expect(response.statusCode).toBe(400);
  });

  test("PATCH and DELETE return 403 for someone else's rating", async () => {
    const { body: created } = await request(app).post("/api/ratings").set("Authorization", alice.auth).send(rating);

    const patch = await request(app)
      .patch(`/api/ratings/${created.id}`)
      .set("Authorization", bob.auth)
      .send({ isAnonymous: true });
    const remove = await request(app).delete(`/api/ratings/${created.id}`).set("Authorization", bob.auth);

    expect(patch.statusCode).toBe(403);
    expect(remove.statusCode).toBe(403);
  });

  test("DELETE removes your own rating", async () => {
    const { body: created } = await request(app).post("/api/ratings").set("Authorization", alice.auth).send(rating);

    const response = await request(app).delete(`/api/ratings/${created.id}`).set("Authorization", alice.auth);
    const ratings = await request(app).get("/api/ratings");

    expect(response.statusCode).toBe(204);
    expect(ratings.body.some((entry) => entry.id === created.id)).toBe(false);
  });

  test("DELETE returns 404 for a rating that doesn't exist", async () => {
    const response = await request(app).delete("/api/ratings/99999").set("Authorization", alice.auth);

    expect(response.statusCode).toBe(404);
  });

});

describe("rating upvotes", () => {

  // A fresh rating owned by Alice, so each test starts from zero upvotes.
  async function createRating() {
    const { body } = await request(app).post("/api/ratings").set("Authorization", alice.auth).send(rating);
    return body;
  }

  test("POST upvotes another student's rating and returns the new count", async () => {
    const created = await createRating();

    const response = await request(app)
      .post(`/api/ratings/${created.id}/upvote`)
      .set("Authorization", bob.auth);

    expect(response.statusCode).toBe(200);
    expect(response.body).toMatchObject({ id: created.id, numUpvotes: 1 });
  });

  test("POST lets a student upvote their own rating", async () => {
    const created = await createRating();

    const response = await request(app)
      .post(`/api/ratings/${created.id}/upvote`)
      .set("Authorization", alice.auth);

    expect(response.statusCode).toBe(200);
    expect(response.body.numUpvotes).toBe(1);
  });

  test("POST refuses a second upvote from the same student with 409", async () => {
    const created = await createRating();
    await request(app).post(`/api/ratings/${created.id}/upvote`).set("Authorization", bob.auth);

    const response = await request(app)
      .post(`/api/ratings/${created.id}/upvote`)
      .set("Authorization", bob.auth);

    expect(response.statusCode).toBe(409);
    expect(response.body.error).toMatch(/already upvoted/i);
  });

  test("POST counts upvotes from different students", async () => {
    const created = await createRating();
    await request(app).post(`/api/ratings/${created.id}/upvote`).set("Authorization", alice.auth);
    const response = await request(app)
      .post(`/api/ratings/${created.id}/upvote`)
      .set("Authorization", bob.auth);

    expect(response.body.numUpvotes).toBe(2);
  });

  test("POST returns 404 for a rating that doesn't exist", async () => {
    const response = await request(app).post("/api/ratings/99999/upvote").set("Authorization", alice.auth);

    expect(response.statusCode).toBe(404);
  });

  test("POST rejects a non-numeric rating id", async () => {
    const response = await request(app).post("/api/ratings/abc/upvote").set("Authorization", alice.auth);

    expect(response.statusCode).toBe(400);
  });

  test("DELETE removes your upvote and returns the new count", async () => {
    const created = await createRating();
    await request(app).post(`/api/ratings/${created.id}/upvote`).set("Authorization", bob.auth);

    const response = await request(app)
      .delete(`/api/ratings/${created.id}/upvote`)
      .set("Authorization", bob.auth);

    expect(response.statusCode).toBe(200);
    expect(response.body.numUpvotes).toBe(0);
  });

  test("DELETE refuses when you hadn't upvoted it", async () => {
    const created = await createRating();

    const response = await request(app)
      .delete(`/api/ratings/${created.id}/upvote`)
      .set("Authorization", bob.auth);

    expect(response.statusCode).toBe(409);
  });

  test("DELETE only removes your own upvote", async () => {
    const created = await createRating();
    await request(app).post(`/api/ratings/${created.id}/upvote`).set("Authorization", alice.auth);
    await request(app).post(`/api/ratings/${created.id}/upvote`).set("Authorization", bob.auth);

    const response = await request(app)
      .delete(`/api/ratings/${created.id}/upvote`)
      .set("Authorization", bob.auth);

    expect(response.body.numUpvotes).toBe(1);
  });

  test("GET /votes/mine lists only the token student's upvotes", async () => {
    const created = await createRating();
    await request(app).post(`/api/ratings/${created.id}/upvote`).set("Authorization", bob.auth);

    const mine = await request(app).get("/api/ratings/votes/mine").set("Authorization", bob.auth);
    const alices = await request(app).get("/api/ratings/votes/mine").set("Authorization", alice.auth);

    expect(mine.statusCode).toBe(200);
    // The mock data layer keeps votes for the whole file, so earlier tests may
    // have left Bob's votes behind; this rating must be among them.
    expect(mine.body).toEqual(
      expect.arrayContaining([expect.objectContaining({ ratingId: created.id, userId: bob.user.id })]),
    );
    expect(mine.body.every((vote) => vote.userId === bob.user.id)).toBe(true);
    expect(alices.body.some((vote) => vote.ratingId === created.id)).toBe(false);
  });

});

describe("favorites", () => {

  test("POST saves the favorite for the token's student", async () => {
    const response = await request(app)
      .post("/api/favorites")
      .set("Authorization", alice.auth)
      .send({ userId: 1, spaceId: 6 });

    expect(response.statusCode).toBe(201);
    expect(response.body).toEqual({ userId: alice.user.id, spaceId: 6, createdAt: expect.any(String) });
  });

  test("POST rejects a bad spaceId", async () => {
    const response = await request(app).post("/api/favorites").set("Authorization", alice.auth).send({ spaceId: "x" });

    expect(response.statusCode).toBe(400);
  });

  test("DELETE removes your own favorite", async () => {
    await request(app).post("/api/favorites").set("Authorization", alice.auth).send({ spaceId: 7 });

    const response = await request(app)
      .delete(`/api/favorites/${alice.user.id}/7`)
      .set("Authorization", alice.auth);
    const favorites = await request(app).get(`/api/favorites/user/${alice.user.id}`);

    expect(response.statusCode).toBe(204);
    expect(favorites.body.some((favorite) => favorite.spaceId === 7)).toBe(false);
  });

  test("DELETE returns 403 for someone else's favorites", async () => {
    const response = await request(app)
      .delete(`/api/favorites/${alice.user.id}/6`)
      .set("Authorization", bob.auth);

    expect(response.statusCode).toBe(403);
  });

});

describe("suggestions", () => {

  test("POST saves the suggestion for the token's student", async () => {
    const response = await request(app)
      .post("/api/suggestions")
      .set("Authorization", alice.auth)
      .send({ userId: 1, locationId: 1, name: "  Window nook ", description: "Sunny", type: "addition" });

    expect(response.statusCode).toBe(201);
    expect(response.body).toMatchObject({
      userId: alice.user.id,
      locationId: 1,
      name: "Window nook",
      description: "Sunny",
      type: "addition",
      numUpvotes: 0,
      status: "processed",
      createdAt: expect.any(String),
    });
  });

  test.each([
    ["a missing name", { locationId: 1, type: "addition" }],
    ["a bad locationId", { locationId: "x", name: "Nook", type: "addition" }],
    ["an unknown type", { locationId: 1, name: "Nook", type: "other" }],
  ])("POST rejects %s", async (_label, body) => {
    const response = await request(app).post("/api/suggestions").set("Authorization", alice.auth).send(body);

    expect(response.statusCode).toBe(400);
  });

  test("DELETE removes your own suggestion", async () => {
    const created = await request(app)
      .post("/api/suggestions")
      .set("Authorization", alice.auth)
      .send({ locationId: 1, name: "Stairwell bench", type: "addition" });

    const response = await request(app).delete(`/api/suggestions/${created.body.id}`).set("Authorization", alice.auth);

    expect(response.statusCode).toBe(204);
    const all = await request(app).get("/api/suggestions");
    expect(all.body.map((s) => s.id)).not.toContain(created.body.id);
  });

  test("DELETE returns 403 for someone else's suggestion and keeps it", async () => {
    const created = await request(app)
      .post("/api/suggestions")
      .set("Authorization", alice.auth)
      .send({ locationId: 1, name: "Corner table", type: "addition" });

    const response = await request(app).delete(`/api/suggestions/${created.body.id}`).set("Authorization", bob.auth);

    expect(response.statusCode).toBe(403);
    const all = await request(app).get("/api/suggestions");
    expect(all.body.map((s) => s.id)).toContain(created.body.id);
  });

  test.each([
    ["an unknown suggestion", "99999", 404],
    ["a bad id", "abc", 400],
  ])("DELETE returns the right error for %s", async (_label, id, status) => {
    const response = await request(app).delete(`/api/suggestions/${id}`).set("Authorization", alice.auth);

    expect(response.statusCode).toBe(status);
  });

});

describe("users", () => {

  test("PATCH returns 403 for someone else's account", async () => {
    const response = await request(app)
      .patch(`/api/users/${alice.user.id}`)
      .set("Authorization", bob.auth)
      .send({ allowsNotifications: true });

    expect(response.statusCode).toBe(403);
  });

  test.each([
    ["a field students can't change", { email: "new@calvin.edu" }],
    ["a wrong type", { allowsNotifications: "yes" }],
    ["nothing", {}],
  ])("PATCH rejects %s", async (_label, body) => {
    const response = await request(app)
      .patch(`/api/users/${alice.user.id}`)
      .set("Authorization", alice.auth)
      .send(body);

    expect(response.statusCode).toBe(400);
  });

});

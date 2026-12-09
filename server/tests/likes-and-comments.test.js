// Tests liking and disliking ratings, commenting on ratings, and voting on
// comments, through the REST API against the mock data layer.

const request = require("supertest");
const app = require("../app");
const { logInAs } = require("./support/auth");

const newRating = { spaceId: 6, numStars: 4, crowdRating: 40, perceivedNoise: "lowBuzz", description: "Nice" };

let alice;
let bob;

beforeAll(async () => {
  alice = await logInAs(app, "alice.comments@calvin.edu", "Alice");
  bob = await logInAs(app, "bob.comments@calvin.edu", "Bob");
});

async function aliceRating() {
  const response = await request(app).post("/api/ratings").set("Authorization", alice.auth).send(newRating);
  return response.body;
}

const vote = (path, who, value) => request(app).put(path).set("Authorization", who.auth).send({ vote: value });

describe("without a token", () => {
  test.each([
    ["PUT /api/ratings/1/vote", (r) => r.put("/api/ratings/1/vote").send({ vote: 1 })],
    ["GET /api/ratings/1/comments", (r) => r.get("/api/ratings/1/comments")],
    ["POST /api/ratings/1/comments", (r) => r.post("/api/ratings/1/comments").send({ body: "Hi" })],
    ["PATCH /api/comments/1", (r) => r.patch("/api/comments/1").send({ body: "Hi" })],
    ["DELETE /api/comments/1", (r) => r.delete("/api/comments/1")],
    ["PUT /api/comments/1/vote", (r) => r.put("/api/comments/1/vote").send({ vote: 1 })],
  ])("%s returns 401", async (_label, send) => {
    expect((await send(request(app))).statusCode).toBe(401);
  });
});

describe("liking and disliking ratings", () => {
  test("a like, a switch to dislike, and removing the vote update both counts", async () => {
    const rating = await aliceRating();

    let response = await vote(`/api/ratings/${rating.id}/vote`, bob, 1);
    expect(response.statusCode).toBe(200);
    expect(response.body).toMatchObject({ numUpvotes: 1, numDownvotes: 0 });

    response = await vote(`/api/ratings/${rating.id}/vote`, bob, -1);
    expect(response.body).toMatchObject({ numUpvotes: 0, numDownvotes: 1 });

    response = await vote(`/api/ratings/${rating.id}/vote`, alice, 1);
    expect(response.body).toMatchObject({ numUpvotes: 1, numDownvotes: 1 });

    response = await vote(`/api/ratings/${rating.id}/vote`, bob, 0);
    expect(response.body).toMatchObject({ numUpvotes: 1, numDownvotes: 0 });
  });

  test("my votes list says which way I voted", async () => {
    const rating = await aliceRating();
    await vote(`/api/ratings/${rating.id}/vote`, bob, -1);

    const response = await request(app).get("/api/ratings/votes/mine").set("Authorization", bob.auth);
    expect(response.body).toEqual(expect.arrayContaining([expect.objectContaining({ ratingId: rating.id, vote: -1 })]));
  });

  test("rejects a vote that isn't 1, -1 or 0", async () => {
    const rating = await aliceRating();
    const response = await vote(`/api/ratings/${rating.id}/vote`, bob, 5);
    expect(response.statusCode).toBe(400);
    expect(response.body.field).toBe("vote");
  });

  test("returns 404 for an unknown rating", async () => {
    expect((await vote("/api/ratings/999999/vote", bob, 1)).statusCode).toBe(404);
  });
});

describe("comments", () => {
  test("anyone logged in can comment; the list names authors and marks your own", async () => {
    const rating = await aliceRating();
    const posted = await request(app)
      .post(`/api/ratings/${rating.id}/comments`)
      .set("Authorization", bob.auth)
      .send({ body: "  Agreed, very calm!  " });

    expect(posted.statusCode).toBe(201);
    expect(posted.body).toMatchObject({ body: "Agreed, very calm!", authorName: "Bob", isMine: true, myVote: 0 });

    const forAlice = await request(app).get(`/api/ratings/${rating.id}/comments`).set("Authorization", alice.auth);
    expect(forAlice.body).toHaveLength(1);
    expect(forAlice.body[0]).toMatchObject({ isMine: false, authorName: "Bob" });
    expect(forAlice.body[0].deletedAt).toBeUndefined();
  });

  test("anonymous comments hide the author from everyone else", async () => {
    const rating = await aliceRating();
    await request(app)
      .post(`/api/ratings/${rating.id}/comments`)
      .set("Authorization", bob.auth)
      .send({ body: "Secret tip", isAnonymous: true });

    const forAlice = await request(app).get(`/api/ratings/${rating.id}/comments`).set("Authorization", alice.auth);
    expect(forAlice.body[0]).toMatchObject({ authorName: null, userId: null, isAnonymous: true });
  });

  test("keeps the rating's comment count in step", async () => {
    const rating = await aliceRating();
    const first = await request(app)
      .post(`/api/ratings/${rating.id}/comments`)
      .set("Authorization", bob.auth)
      .send({ body: "One" });
    await request(app).post(`/api/ratings/${rating.id}/comments`).set("Authorization", alice.auth).send({ body: "Two" });

    let all = await request(app).get("/api/ratings");
    expect(all.body.find((r) => r.id === rating.id).numComments).toBe(2);

    await request(app).delete(`/api/comments/${first.body.id}`).set("Authorization", bob.auth);
    all = await request(app).get("/api/ratings");
    expect(all.body.find((r) => r.id === rating.id).numComments).toBe(1);
  });

  test("rejects an empty or too long comment", async () => {
    const rating = await aliceRating();
    const post = (body) =>
      request(app).post(`/api/ratings/${rating.id}/comments`).set("Authorization", bob.auth).send({ body });

    expect((await post("   ")).statusCode).toBe(400);
    expect((await post("x".repeat(501))).statusCode).toBe(400);
  });

  test("only the author can edit; a new text marks it edited", async () => {
    const rating = await aliceRating();
    const posted = await request(app)
      .post(`/api/ratings/${rating.id}/comments`)
      .set("Authorization", bob.auth)
      .send({ body: "Frist" });

    const byAlice = await request(app)
      .patch(`/api/comments/${posted.body.id}`)
      .set("Authorization", alice.auth)
      .send({ body: "Hacked" });
    expect(byAlice.statusCode).toBe(403);

    const byBob = await request(app)
      .patch(`/api/comments/${posted.body.id}`)
      .set("Authorization", bob.auth)
      .send({ body: "First", isAnonymous: true });
    expect(byBob.statusCode).toBe(200);
    expect(byBob.body).toMatchObject({ body: "First", isAnonymous: true, editedAt: expect.any(String) });
  });

  test("only the author can delete; a deleted comment disappears from the list", async () => {
    const rating = await aliceRating();
    const posted = await request(app)
      .post(`/api/ratings/${rating.id}/comments`)
      .set("Authorization", bob.auth)
      .send({ body: "Bye" });

    expect((await request(app).delete(`/api/comments/${posted.body.id}`).set("Authorization", alice.auth)).statusCode).toBe(403);
    expect((await request(app).delete(`/api/comments/${posted.body.id}`).set("Authorization", bob.auth)).statusCode).toBe(204);

    const list = await request(app).get(`/api/ratings/${rating.id}/comments`).set("Authorization", bob.auth);
    expect(list.body).toEqual([]);
    expect((await request(app).delete(`/api/comments/${posted.body.id}`).set("Authorization", bob.auth)).statusCode).toBe(404);
  });

  test("comments can be liked and disliked, one vote per student", async () => {
    const rating = await aliceRating();
    const posted = await request(app)
      .post(`/api/ratings/${rating.id}/comments`)
      .set("Authorization", bob.auth)
      .send({ body: "Vote on me" });
    const path = `/api/comments/${posted.body.id}/vote`;

    let response = await vote(path, alice, 1);
    expect(response.body).toMatchObject({ numUpvotes: 1, numDownvotes: 0, myVote: 1 });

    response = await vote(path, alice, -1);
    expect(response.body).toMatchObject({ numUpvotes: 0, numDownvotes: 1, myVote: -1 });

    response = await vote(path, alice, 0);
    expect(response.body).toMatchObject({ numUpvotes: 0, numDownvotes: 0, myVote: 0 });
  });
});

describe("suggestions", () => {
  test("GET lists suggestions newest first", async () => {
    await request(app)
      .post("/api/suggestions")
      .set("Authorization", alice.auth)
      .send({ locationId: 1, name: "Older nook", type: "addition" });
    await new Promise((resolve) => setTimeout(resolve, 5));
    await request(app)
      .post("/api/suggestions")
      .set("Authorization", bob.auth)
      .send({ locationId: 1, name: "Newer nook", type: "addition" });

    const response = await request(app).get("/api/suggestions");
    expect(response.statusCode).toBe(200);
    const names = response.body.map((s) => s.name);
    expect(names.indexOf("Newer nook")).toBeLessThan(names.indexOf("Older nook"));
  });
});

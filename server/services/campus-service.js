// Business logic layer.
//
// Sits between the REST routes and the data repository. It applies domain
// rules and shapes raw rows into the API responses the client expects. It is
// agnostic to the data source (mock vs Supabase) — it only calls the
// repository facade in server/data.

const repository = require("../data");
const { AppError } = require("./errors");

// --- Derived space metrics -------------------------------------------------

// Overall rating is calculated as an average because it represents the
// accumulated opinion of all submitted ratings for the space.
// The result is rounded to one decimal place for consistent API output.
function computeOverallRating(ratings) {
  if (!ratings || ratings.length === 0) return 0;
  const total = ratings.reduce((sum, rating) => sum + rating.numStars, 0);
  return Math.round((total / ratings.length) * 10) / 10;
}

// The time a rating describes: the visit time the student picked, or when it
// was posted for ratings without one.
function ratingTime(rating) {
  return new Date(rating.visitedAt ?? rating.createdAt);
}

// The rating describing the latest time. A rating posted now about earlier
// today doesn't replace a rating about a later time.
function latestRating(ratings) {
  return ratings.reduce((a, b) => (ratingTime(a) > ratingTime(b) ? a : b));
}

// Crowd level is intentionally based on the most recent rating rather than
// an average because it is meant to represent the current condition of the
// space. A value of 0 is used when no ratings are available.
function computeCrowdRating(ratings) {
  if (!ratings || ratings.length === 0) return 0;
  return latestRating(ratings).crowdRating;
}

// Noise level also comes from the most recent rating because noise is treated
// as a current condition rather than a historical average.
// Returning null distinguishes "no noise data available" from a real
// noise-level value.
function computeCurrentNoiseLevel(ratings) {
  if (!ratings || ratings.length === 0) return null;
  return latestRating(ratings).perceivedNoise;
}

// --- Users -----------------------------------------------------------------

async function getUserByEmail(email) {
  return repository.getUserByEmail(email);
}

async function updateUser(id, changes) {
  return repository.updateUser(id, changes);
}

// --- Spaces ----------------------------------------------------------------

// Derived values are recalculated from ratings instead of trusting values that
// may already exist on the space row. This keeps the API response consistent
// with the current rating data and prevents stale metrics from being returned.
function withMetrics(space, ratings) {
  return {
    ...space,
    overallRating: computeOverallRating(ratings),
    crowdRating: computeCrowdRating(ratings),
    currentNoiseLevel: computeCurrentNoiseLevel(ratings),
  };
}

// Group ratings by spaceId once before enriching the spaces.
// This avoids scanning the entire ratings array separately for every space,
// keeping the operation O(spaces + ratings) instead of O(spaces * ratings).
function enrichSpaces(spaces, ratings) {
  const ratingsBySpace = new Map();

  for (const rating of ratings) {
    const list = ratingsBySpace.get(rating.spaceId) ?? [];
    list.push(rating);
    ratingsBySpace.set(rating.spaceId, list);
  }

  return spaces.map((space) =>
    withMetrics(space, ratingsBySpace.get(space.id) ?? []),
  );
}

// Fetch spaces and ratings in parallel because neither query depends on the
// other. Once both finish, the spaces are enriched with their derived metrics.
async function getSpaces() {
  const [spaces, ratings] = await Promise.all([
    repository.getAllSpaces(),
    repository.getAllRatings(),
  ]);

  return enrichSpaces(spaces, ratings);
}

// Only ratings for the selected space are needed here, so the service avoids
// fetching every rating in the database when building a single-space response.
async function getSpaceById(id) {
  const space = await repository.getSpaceById(id);
  if (!space) return null;

  const ratings = await repository.getRatingsBySpaceId(space.id);
  return withMetrics(space, ratings);
}

// The repository returns the spaces belonging to the requested location.
// Ratings are then used to calculate the current derived values for those
// spaces before they are sent through the API.
async function getSpacesByLocationId(locationId) {
  const [spaces, ratings] = await Promise.all([
    repository.getSpacesByLocationId(locationId),
    repository.getAllRatings(),
  ]);

  return enrichSpaces(spaces, ratings);
}

// --- Locations -------------------------------------------------------------

// "07:00:00" (a Postgres time) -> "07:00".
function toClock(time) {
  return String(time).slice(0, 5);
}

// Each building's opening periods, keyed by location id. Days are 0 (Sunday)
// to 6 (Saturday); a closesAt at or before opensAt runs past midnight. If the
// hours can't be read (e.g. the locationHours table hasn't been created yet),
// buildings get no hours, which the app treats as "hours unknown" rather than
// failing to load any buildings.
async function getWeeklyHoursByLocation() {
  let rows;
  try {
    rows = await repository.getAllLocationHours();
  } catch (err) {
    console.warn("Could not load building hours:", err.message);
    rows = [];
  }
  const byLocation = new Map();
  for (const row of rows ?? []) {
    const period = { dayOfWeek: row.dayOfWeek, opensAt: toClock(row.opensAt), closesAt: toClock(row.closesAt) };
    if (!byLocation.has(row.locationId)) byLocation.set(row.locationId, []);
    byLocation.get(row.locationId).push(period);
  }
  for (const periods of byLocation.values()) {
    periods.sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.opensAt.localeCompare(b.opensAt));
  }
  return byLocation;
}

// Locations, floors, and enriched spaces are fetched in parallel and combined
// here so the client receives one complete location object instead of having
// to make separate requests and join the related data itself.
async function getLocations() {
  const [locations, floors, spaces, hours] = await Promise.all([
    repository.getAllLocations(),
    repository.getAllFloors(),
    getSpaces(),
    getWeeklyHoursByLocation(),
  ]);

  return locations.map((location) => ({
    ...location,
    floors: floors.filter((floor) => floor.locationId === location.id),
    spaces: spaces.filter((space) => space.locationId === location.id),
    weeklyHours: hours.get(location.id) ?? [],
  }));
}

// For a single location, only the floors and spaces related to that location
// are requested. These independent operations are performed in parallel before
// being combined into the response object.
async function getLocationById(id) {
  const location = await repository.getLocationById(id);
  if (!location) return null;

  const [floors, spaces, hours] = await Promise.all([
    repository.getFloorsByLocationId(location.id),
    getSpacesByLocationId(location.id),
    getWeeklyHoursByLocation(),
  ]);

  return {
    ...location,
    floors,
    spaces,
    weeklyHours: hours.get(location.id) ?? [],
  };
}

// --- Ratings ---------------------------------------------------------------

/** "Noah De Vries" -> "Noah D."; just the first name when there is no last name. */
function authorName(user) {
  if (!user?.firstName) return null;
  const last = typeof user.lastName === "string" ? user.lastName.trim() : "";
  return last ? `${user.firstName} ${last[0].toUpperCase()}.` : user.firstName;
}

/**
 * Adds authorName ("Noah D.") to each rating, so the app can say who wrote it.
 * Anonymous ratings, and ratings whose author deleted their account, get null.
 */
async function withAuthorNames(ratings) {
  const ids = [...new Set(ratings.filter((r) => !r.isAnonymous && r.userId != null).map((r) => r.userId))];
  const users = ids.length > 0 ? await repository.getUserNamesByIds(ids) : [];
  const byId = new Map(users.map((user) => [String(user.id), user]));
  return ratings.map((rating) => ({
    ...rating,
    authorName: rating.isAnonymous ? null : authorName(byId.get(String(rating.userId))),
  }));
}

async function getRatings() {
  return withAuthorNames(await repository.getAllRatings());
}

async function getRatingsBySpaceId(spaceId) {
  return withAuthorNames(await repository.getRatingsBySpaceId(spaceId));
}

// --- Favorites -------------------------------------------------------------

async function getFavoritesByUserId(userId) {
  return repository.getFavoritesByUserId(userId);
}

// --- Reference data --------------------------------------------------------

async function getAmenities() {
  return repository.getAllAmenities();
}

async function getCategories() {
  return repository.getAllCategories();
}

// --- Notifications ---------------------------------------------------------

async function getNotificationsByUserId(userId) {
  return repository.getNotificationsByUserId(userId);
}

// --- Write operations ------------------------------------------------------

// Write operations are delegated to the repository layer so this service stays
// independent of whether the application is currently using mock data or
// Supabase as its data source.
async function createRating(rating) {
  return repository.createRating(rating);
}

async function getRatingById(id) {
  return repository.getRatingById(id);
}

async function updateRating(id, changes) {
  return repository.updateRating(id, changes);
}

async function deleteRating(id) {
  return repository.deleteRating(id);
}

// --- Rating upvotes --------------------------------------------------------

// A rating's public count is the number of rows in "ratingVotes", so it is
// recounted after every change instead of being incremented blindly. That
// keeps the count correct even if a vote was added or removed out of band.
async function recountUpvotes(ratingId) {
  const votes = await repository.getRatingVotesByRatingId(ratingId);
  return repository.updateRating(ratingId, { numUpvotes: votes.length });
}

/** The rating ids the given student has upvoted, for marking ratings in the app. */
async function getRatingVotesByUserId(userId) {
  return repository.getRatingVotesByUserId(userId);
}

/**
 * Upvotes a rating for the given student. Every student may upvote a rating
 * once, including their own; the composite primary key on "ratingVotes"
 * enforces that, and a repeat is reported as a conflict.
 *
 * @returns {Promise<object>} The rating with its new numUpvotes.
 * @throws {AppError} 404 for an unknown rating, 409 if already upvoted.
 */
async function addRatingUpvote(ratingId, userId) {
  const rating = await repository.getRatingById(ratingId);
  if (!rating) throw new AppError(404, "Rating not found");

  const { duplicate } = await repository.createRatingVote({
    ratingId,
    userId,
    createdAt: new Date().toISOString(),
  });
  if (duplicate) throw new AppError(409, "You already upvoted this rating.");

  return recountUpvotes(ratingId);
}

/**
 * Removes the given student's upvote from a rating.
 *
 * @returns {Promise<object>} The rating with its new numUpvotes.
 * @throws {AppError} 404 for an unknown rating, 409 if not upvoted.
 */
async function removeRatingUpvote(ratingId, userId) {
  const rating = await repository.getRatingById(ratingId);
  if (!rating) throw new AppError(404, "Rating not found");

  const deleted = await repository.deleteRatingVote(ratingId, userId);
  if (deleted === 0) throw new AppError(409, "You haven't upvoted this rating.");

  return recountUpvotes(ratingId);
}

async function createFavorite(favorite) {
  return repository.createFavorite(favorite);
}

async function deleteFavorite(userId, spaceId) {
  return repository.deleteFavorite(userId, spaceId);
}

async function createSpotSuggestion(suggestion) {
  return repository.createSpotSuggestion(suggestion);
}

module.exports = {
  computeOverallRating,
  computeCrowdRating,
  computeCurrentNoiseLevel,
  getUserByEmail,
  updateUser,
  getSpaces,
  getSpaceById,
  getSpacesByLocationId,
  getLocations,
  getLocationById,
  getRatings,
  getRatingsBySpaceId,
  getFavoritesByUserId,
  getAmenities,
  getCategories,
  getNotificationsByUserId,
  createRating,
  getRatingById,
  updateRating,
  deleteRating,
  getRatingVotesByUserId,
  addRatingUpvote,
  removeRatingUpvote,
  createFavorite,
  deleteFavorite,
  createSpotSuggestion,
};

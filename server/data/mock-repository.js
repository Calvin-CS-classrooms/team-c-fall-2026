// Mock data repository.
//
// Wraps the bundled mock arrays in server/data-mock as async functions so the
// business logic layer can call them identically to the Supabase repository.
// Used only by the tests (USE_MOCK_DATA=true in jest.setup.js); the running
// server always uses Supabase.

const users = require("../data-mock/users");
const locations = require("../data-mock/locations");
const locationHours = require("../data-mock/location-hours");
const spaces = require("../data-mock/spaces");
const floors = require("../data-mock/floors");
const ratings = require("../data-mock/ratings");
const favorites = require("../data-mock/favorites");
const amenities = require("../data-mock/amenities");
const categories = require("../data-mock/categories");
const notifications = require("../data-mock/notifications");

const suggestions = [];

// Simulate a small network/db latency so async behavior matches Supabase.
const delay = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

async function getUserByEmail(email) {
  await delay();
  return users.find((user) => String(user.email).toLowerCase() === String(email).toLowerCase()) ?? null;
}

async function updateUser(id, changes) {
  await delay();
  const user = users.find((entry) => String(entry.id) === String(id));
  if (!user) return null;
  Object.assign(user, changes);
  return user;
}

async function getAllLocations() {
  await delay();
  return locations;
}

async function getAllLocationHours() {
  await delay();
  return locationHours;
}

async function getLocationById(id) {
  await delay();
  return locations.find((location) => String(location.id) === String(id)) ?? null;
}

async function getAllSpaces() {
  await delay();
  return spaces;
}

async function getSpaceById(id) {
  await delay();
  return spaces.find((space) => String(space.id) === String(id)) ?? null;
}

async function getSpacesByLocationId(locationId) {
  await delay();
  return spaces.filter((space) => String(space.locationId) === String(locationId));
}

async function getAllFloors() {
  await delay();
  return floors;
}

async function getFloorsByLocationId(locationId) {
  await delay();
  return floors.filter((floor) => String(floor.locationId) === String(locationId));
}

async function getAllRatings() {
  await delay();
  return ratings;
}

async function getUserNamesByIds(ids) {
  await delay();
  return users
    .filter((user) => ids.some((id) => String(id) === String(user.id)))
    .map(({ id, firstName, lastName }) => ({ id, firstName, lastName }));
}

async function getRatingsBySpaceId(spaceId) {
  await delay();
  return ratings.filter((rating) => String(rating.spaceId) === String(spaceId));
}

async function getAllFavorites() {
  await delay();
  return favorites;
}

async function getFavoritesByUserId(userId) {
  await delay();
  return favorites.filter((favorite) => String(favorite.userId) === String(userId));
}

async function getAllAmenities() {
  await delay();
  return amenities;
}

async function getAllCategories() {
  await delay();
  return categories;
}

async function getAllNotifications() {
  await delay();
  return notifications;
}

async function getNotificationsByUserId(userId) {
  await delay();
  return notifications.filter((notification) => String(notification.userId) === String(userId));
}

// --- Auth ------------------------------------------------------------------
//
// A stand-in for Supabase Auth. Every sign-up code is MOCK_SIGNUP_CODE, and
// tokens are "mock-access-<authId>" / "mock-refresh-<authId>". Passwords are
// kept in memory as given: this is test-only data and never leaves the process.

const MOCK_SIGNUP_CODE = "123456";
const authUsers = [];
let nextAuthId = 1;

function authError(code, message, status = 400) {
  return Object.assign(new Error(message), { code, status });
}

function toAuthUser(entry) {
  return { authId: entry.authId, email: entry.email, firstName: entry.firstName, lastName: entry.lastName };
}

function sessionFor(entry) {
  return {
    authUser: toAuthUser(entry),
    session: {
      accessToken: `mock-access-${entry.authId}`,
      refreshToken: `mock-refresh-${entry.authId}`,
      expiresAt: Math.floor(Date.now() / 1000) + 3600,
    },
  };
}

function findAuthUser(email) {
  return authUsers.find((entry) => entry.email === String(email).toLowerCase());
}

async function signUpAuthUser({ email, password, firstName, lastName }) {
  await delay();
  const existing = findAuthUser(email);
  if (existing?.confirmed) return { authId: null, alreadyRegistered: true };
  if (existing) {
    Object.assign(existing, { password, firstName, lastName });
    return { authId: existing.authId, alreadyRegistered: false };
  }
  const entry = {
    authId: `mock-auth-${nextAuthId++}`,
    email: email.toLowerCase(),
    password,
    firstName,
    lastName,
    confirmed: false,
  };
  authUsers.push(entry);
  return { authId: entry.authId, alreadyRegistered: false };
}

async function verifySignUpCode(email, code) {
  await delay();
  const entry = findAuthUser(email);
  if (!entry || code !== MOCK_SIGNUP_CODE) throw authError("otp_expired", "Token has expired or is invalid", 403);
  entry.confirmed = true;
  return sessionFor(entry);
}

async function resendSignUpCode(email) {
  await delay();
  const entry = findAuthUser(email);
  if (entry?.confirmed) throw authError("email_already_confirmed", "Email already confirmed");
}

async function signInWithPassword(email, password) {
  await delay();
  const entry = findAuthUser(email);
  if (!entry || entry.password !== password) throw authError("invalid_credentials", "Invalid login credentials");
  if (!entry.confirmed) throw authError("email_not_confirmed", "Email not confirmed");
  return sessionFor(entry);
}

async function refreshSession(refreshToken) {
  await delay();
  const entry = authUsers.find((candidate) => `mock-refresh-${candidate.authId}` === refreshToken);
  if (!entry) throw authError("refresh_token_not_found", "Invalid Refresh Token", 400);
  return sessionFor(entry);
}

async function getAuthUserFromToken(accessToken) {
  await delay();
  const entry = authUsers.find((candidate) => `mock-access-${candidate.authId}` === accessToken);
  return entry?.confirmed ? toAuthUser(entry) : null;
}

async function getUserByAuthId(authId) {
  await delay();
  return users.find((user) => user.authId === authId) ?? null;
}

async function createUser(fields) {
  await delay();
  const user = {
    id: Math.max(0, ...users.map((existing) => existing.id)) + 1,
    lastName: null,
    createdAt: new Date().toISOString(),
    isVerified: false,
    isAnonymous: false,
    hasLocationAccess: false,
    numRatings: 0,
    allowsNotifications: false,
    deletionScheduledFor: null,
    ...fields,
  };
  users.push(user);
  return user;
}

// --- Write operations (mock) ----------------------------------------------

async function createRating(rating) {
  await delay();
  const next = { ...rating, id: Math.max(0, ...ratings.map((r) => r.id)) + 1 };
  ratings.push(next);
  return next;
}

async function getRatingById(id) {
  await delay();
  return ratings.find((r) => String(r.id) === String(id)) ?? null;
}

async function updateRating(id, changes) {
  await delay();
  const rating = ratings.find((r) => String(r.id) === String(id));
  if (!rating) return null;
  Object.assign(rating, changes);
  return rating;
}

async function deleteRating(id) {
  await delay();
  const index = ratings.findIndex((r) => String(r.id) === String(id));
  if (index !== -1) ratings.splice(index, 1);
}

// --- Rating votes (mock) ---------------------------------------------------

const ratingVotes = [];

async function getRatingVotesByRatingId(ratingId) {
  await delay();
  return ratingVotes.filter((vote) => String(vote.ratingId) === String(ratingId));
}

async function getRatingVotesByUserId(userId) {
  await delay();
  return ratingVotes.filter((vote) => String(vote.userId) === String(userId));
}

async function createRatingVote(vote) {
  await delay();
  const exists = ratingVotes.some(
    (existing) => String(existing.ratingId) === String(vote.ratingId) && String(existing.userId) === String(vote.userId),
  );
  if (exists) return { vote: null, duplicate: true };
  const next = { ...vote, createdAt: vote.createdAt ?? new Date().toISOString() };
  ratingVotes.push(next);
  return { vote: next, duplicate: false };
}

async function deleteRatingVote(ratingId, userId) {
  await delay();
  const index = ratingVotes.findIndex(
    (vote) => String(vote.ratingId) === String(ratingId) && String(vote.userId) === String(userId),
  );
  if (index === -1) return 0;
  ratingVotes.splice(index, 1);
  return 1;
}

async function createFavorite(favorite) {
  await delay();
  favorites.push(favorite);
  return favorite;
}

async function deleteFavorite(userId, spaceId) {
  await delay();
  const index = favorites.findIndex(
    (f) => String(f.userId) === String(userId) && String(f.spaceId) === String(spaceId),
  );
  if (index !== -1) favorites.splice(index, 1);
}

async function createSpotSuggestion(suggestion) {
  await delay();
  const next = {
    ...suggestion,
    id: Math.max(0, ...suggestions.map((s) => s.id)) + 1,
  };
  suggestions.push(next);
  return next;
}

const sameId = (a, b) => String(a) === String(b);

async function upsertRatingVote(vote) {
  await delay();
  const index = ratingVotes.findIndex((v) => sameId(v.ratingId, vote.ratingId) && sameId(v.userId, vote.userId));
  const next = { createdAt: new Date().toISOString(), ...vote };
  if (index === -1) ratingVotes.push(next);
  else ratingVotes[index] = { ...ratingVotes[index], ...next };
  return next;
}

async function getAllSpotSuggestions() {
  await delay();
  return [...suggestions].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function getSpotSuggestionById(id) {
  await delay();
  return suggestions.find((s) => sameId(s.id, id)) ?? null;
}

async function deleteSpotSuggestion(id) {
  await delay();
  const index = suggestions.findIndex((s) => sameId(s.id, id));
  if (index !== -1) suggestions.splice(index, 1);
}

// --- Rating comments (mock) ------------------------------------------------

const comments = [];
const commentVotes = [];

async function getCommentsByRatingId(ratingId) {
  await delay();
  return comments
    .filter((c) => sameId(c.ratingId, ratingId) && !c.deletedAt)
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

async function getCommentById(id) {
  await delay();
  return comments.find((c) => sameId(c.id, id)) ?? null;
}

async function createComment(comment) {
  await delay();
  const next = {
    id: Math.max(0, ...comments.map((c) => c.id)) + 1,
    isAnonymous: false,
    editedAt: null,
    deletedAt: null,
    numUpvotes: 0,
    numDownvotes: 0,
    createdAt: new Date().toISOString(),
    ...comment,
  };
  comments.push(next);
  return next;
}

async function updateComment(id, changes) {
  await delay();
  const comment = comments.find((c) => sameId(c.id, id));
  if (!comment) return null;
  Object.assign(comment, changes);
  return comment;
}

async function getCommentVotesByCommentId(commentId) {
  await delay();
  return commentVotes.filter((v) => sameId(v.commentId, commentId));
}

async function getCommentVotesByUserId(userId, commentIds) {
  await delay();
  const ids = commentIds.map(String);
  return commentVotes.filter((v) => sameId(v.userId, userId) && ids.includes(String(v.commentId)));
}

async function upsertCommentVote(vote) {
  await delay();
  const index = commentVotes.findIndex((v) => sameId(v.commentId, vote.commentId) && sameId(v.userId, vote.userId));
  const next = { createdAt: new Date().toISOString(), ...vote };
  if (index === -1) commentVotes.push(next);
  else commentVotes[index] = { ...commentVotes[index], ...next };
  return next;
}

async function deleteCommentVote(commentId, userId) {
  await delay();
  const index = commentVotes.findIndex((v) => sameId(v.commentId, commentId) && sameId(v.userId, userId));
  if (index !== -1) commentVotes.splice(index, 1);
}

module.exports = {
  getUserByEmail,
  getUserNamesByIds,
  updateUser,
  getAllLocations,
  getAllLocationHours,
  getLocationById,
  getAllSpaces,
  getSpaceById,
  getSpacesByLocationId,
  getAllFloors,
  getFloorsByLocationId,
  getAllRatings,
  getRatingsBySpaceId,
  getAllFavorites,
  getFavoritesByUserId,
  getAllAmenities,
  getAllCategories,
  getAllNotifications,
  getNotificationsByUserId,
  MOCK_SIGNUP_CODE,
  signUpAuthUser,
  verifySignUpCode,
  resendSignUpCode,
  signInWithPassword,
  refreshSession,
  getAuthUserFromToken,
  getUserByAuthId,
  createUser,
  createRating,
  getRatingById,
  updateRating,
  deleteRating,
  getRatingVotesByRatingId,
  getRatingVotesByUserId,
  createRatingVote,
  deleteRatingVote,
  createFavorite,
  deleteFavorite,
  createSpotSuggestion,
  upsertRatingVote,
  getAllSpotSuggestions,
  getSpotSuggestionById,
  deleteSpotSuggestion,
  getCommentsByRatingId,
  getCommentById,
  createComment,
  updateComment,
  getCommentVotesByCommentId,
  getCommentVotesByUserId,
  upsertCommentVote,
  deleteCommentVote,
};

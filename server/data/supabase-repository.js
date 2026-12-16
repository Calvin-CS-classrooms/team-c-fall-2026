// Supabase database access layer.
//
// Thin query functions over the Supabase client. Each function returns raw
// rows from the matching table (camelCase columns, matching the schema and
// the client types). The business logic layer shapes these into API responses.
//
// Table names follow the validated schema: users, locations, spaces, floors,
// ratings, favorites, amenities, spaceAmenities, categories, spotSuggestions,
// notifications, suggestionVotes.

const supabase = require("../config/supabase");

async function getUserByEmail(email) {
  const { data, error } = await supabase.from("users").select("*").eq("email", email).maybeSingle();
  if (error) throw error;
  return data;
}

async function updateUser(id, changes) {
  const { data, error } = await supabase
    .from("users")
    .update(changes)
    .eq("id", id)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data;
}

// Only the name columns: used to label ratings with their author.
async function getUserNamesByIds(ids) {
  const { data, error } = await supabase.from("users").select("id,firstName,lastName").in("id", ids);
  if (error) throw error;
  return data;
}

async function getAllLocations() {
  const { data, error } = await supabase.from("locations").select("*");
  if (error) throw error;
  return data;
}

// Every building's opening periods (see supabase/migrations/20261208_location_hours.sql).
async function getAllLocationHours() {
  const { data, error } = await supabase.from("locationHours").select("locationId,dayOfWeek,opensAt,closesAt");
  if (error) throw error;
  return data;
}

async function getLocationById(id) {
  const { data, error } = await supabase.from("locations").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

async function getAllSpaces() {
  const { data, error } = await supabase.from("spaces").select("*");
  if (error) throw error;
  return data;
}

async function getSpaceById(id) {
  const { data, error } = await supabase.from("spaces").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

async function getSpacesByLocationId(locationId) {
  const { data, error } = await supabase.from("spaces").select("*").eq("locationId", locationId);
  if (error) throw error;
  return data;
}

async function getAllFloors() {
  const { data, error } = await supabase.from("floors").select("*");
  if (error) throw error;
  return data;
}

async function getFloorsByLocationId(locationId) {
  const { data, error } = await supabase.from("floors").select("*").eq("locationId", locationId);
  if (error) throw error;
  return data;
}

async function getAllRatings() {
  const { data, error } = await supabase.from("ratings").select("*");
  if (error) throw error;
  return data;
}

async function getRatingsBySpaceId(spaceId) {
  const { data, error } = await supabase.from("ratings").select("*").eq("spaceId", spaceId);
  if (error) throw error;
  return data;
}

async function getAllFavorites() {
  const { data, error } = await supabase.from("favorites").select("*");
  if (error) throw error;
  return data;
}

async function getFavoritesByUserId(userId) {
  const { data, error } = await supabase.from("favorites").select("*").eq("userId", userId);
  if (error) throw error;
  return data;
}

async function getAllAmenities() {
  const { data, error } = await supabase.from("amenities").select("*");
  if (error) throw error;
  return data;
}

async function getAllCategories() {
  const { data, error } = await supabase.from("categories").select("*");
  if (error) throw error;
  return data;
}

async function getAllNotifications() {
  const { data, error } = await supabase.from("notifications").select("*");
  if (error) throw error;
  return data;
}

async function getNotificationsByUserId(userId) {
  const { data, error } = await supabase.from("notifications").select("*").eq("userId", userId);
  if (error) throw error;
  return data;
}

// --- Auth ------------------------------------------------------------------
//
// Supabase Auth keeps the accounts: it stores each password as a bcrypt hash
// (this server never stores or logs passwords), emails the sign-up code, and
// issues the access tokens the app sends with every write.
//
// Each sign-in style call gets a fresh client. Signing in on the shared client
// would make its later database queries run as that student instead of with
// the service role.

const { createClient } = require("@supabase/supabase-js");

function authClient() {
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  });
}

/** Turns a Supabase Auth error into an Error carrying its `code` and `status`. */
function authError(error) {
  return Object.assign(new Error(error.message), { code: error.code, status: error.status });
}

/** The parts of a Supabase session the app needs. */
function toSession(session) {
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: session.expires_at,
  };
}

/** The parts of a Supabase Auth user used to create the matching users row. */
function toAuthUser(user) {
  const metadata = user.user_metadata ?? {};
  return {
    authId: user.id,
    email: user.email,
    firstName: metadata.firstName ?? null,
    lastName: metadata.lastName ?? null,
  };
}

/**
 * Creates an unconfirmed Supabase Auth user and emails them a sign-up code
 * (the "Confirm signup" email template shows {{ .Token }}). Signing up again
 * with an email that isn't confirmed yet sends a new code.
 *
 * Supabase hides whether an email is taken: depending on project settings it
 * returns either an obfuscated user with no identities or the
 * user_already_exists error. Both are reported as alreadyRegistered.
 *
 * @returns {Promise<{ authId: string|null, alreadyRegistered: boolean }>}
 * @throws The Supabase error (with its `code`) for any other failure.
 */
async function signUpAuthUser({ email, password, firstName, lastName }) {
  const { data, error } = await authClient().auth.signUp({
    email,
    password,
    options: { data: { firstName, lastName } },
  });

  if (error) {
    if (error.code === "user_already_exists") return { authId: null, alreadyRegistered: true };
    throw authError(error);
  }
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return { authId: null, alreadyRegistered: true };
  }
  return { authId: data.user?.id ?? null, alreadyRegistered: false };
}

/**
 * Checks the emailed sign-up code. A correct code confirms the account and
 * signs the student in.
 *
 * @returns {Promise<{ authUser: object, session: object }>}
 * @throws The Supabase error, e.g. code otp_expired for a wrong or old code.
 */
async function verifySignUpCode(email, code) {
  const { data, error } = await authClient().auth.verifyOtp({ email, token: code, type: "email" });
  if (error) throw authError(error);
  return { authUser: toAuthUser(data.user), session: toSession(data.session) };
}

/** Emails a new sign-up code to an account that isn't confirmed yet. */
async function resendSignUpCode(email) {
  const { error } = await authClient().auth.resend({ type: "signup", email });
  if (error) throw authError(error);
}

/**
 * Signs in with an email and password. Supabase compares the password with
 * its stored hash.
 *
 * @returns {Promise<{ authUser: object, session: object }>}
 * @throws The Supabase error, e.g. invalid_credentials or email_not_confirmed.
 */
async function signInWithPassword(email, password) {
  const { data, error } = await authClient().auth.signInWithPassword({ email, password });
  if (error) throw authError(error);
  return { authUser: toAuthUser(data.user), session: toSession(data.session) };
}

/** Swaps a refresh token for a new session, so the app stays logged in. */
async function refreshSession(refreshToken) {
  const { data, error } = await authClient().auth.refreshSession({ refresh_token: refreshToken });
  if (error) throw authError(error);
  return { authUser: toAuthUser(data.user), session: toSession(data.session) };
}

/**
 * Finds who an access token belongs to. Supabase checks the token, so a
 * forged or expired one is refused.
 *
 * @returns {Promise<object|null>} The auth user, or null for a bad token.
 */
async function getAuthUserFromToken(accessToken) {
  // Reading a token doesn't sign the client in, so the shared client is fine.
  const { data, error } = await supabase.auth.getUser(accessToken);
  if (error || !data?.user) return null;
  return toAuthUser(data.user);
}

async function getUserByAuthId(authId) {
  const { data, error } = await supabase.from("users").select("*").eq("authId", authId).maybeSingle();
  if (error) throw error;
  return data;
}

async function createUser(user) {
  const { data, error } = await supabase.from("users").insert(user).select().single();
  if (error) throw error;
  return data;
}

// --- Write operations ------------------------------------------------------

async function createRating(rating) {
  const { data, error } = await supabase.from("ratings").insert(rating).select().maybeSingle();
  if (error) throw error;
  return data;
}

async function getRatingById(id) {
  const { data, error } = await supabase.from("ratings").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

async function updateRating(id, changes) {
  const { data, error } = await supabase.from("ratings").update(changes).eq("id", id).select().maybeSingle();
  if (error) throw error;
  return data;
}

async function deleteRating(id) {
  const { error } = await supabase.from("ratings").delete().eq("id", id);
  if (error) throw error;
}

// --- Rating votes ----------------------------------------------------------

/** Every vote row for one rating, so the service can count them. */
async function getRatingVotesByRatingId(ratingId) {
  const { data, error } = await supabase.from("ratingVotes").select("*").eq("ratingId", ratingId);
  if (error) throw error;
  return data;
}

/** The rating ids one student has upvoted, for marking ratings as upvoted. */
async function getRatingVotesByUserId(userId) {
  const { data, error } = await supabase.from("ratingVotes").select("*").eq("userId", userId);
  if (error) throw error;
  return data;
}

/**
 * Adds one student's upvote on a rating. The composite primary key refuses a
 * second row for the same pair, so a duplicate is reported as `duplicate`.
 *
 * @returns {Promise<{ vote: object|null, duplicate: boolean }>}
 */
async function createRatingVote(vote) {
  const { data, error } = await supabase.from("ratingVotes").insert(vote).select().maybeSingle();
  if (error) {
    // 23505 is Postgres' unique_violation: this student already upvoted it.
    if (error.code === "23505") return { vote: null, duplicate: true };
    throw error;
  }
  return { vote: data, duplicate: false };
}

/** Removes one student's upvote. Returns how many rows were deleted (0 or 1). */
async function deleteRatingVote(ratingId, userId) {
  const { data, error } = await supabase
    .from("ratingVotes")
    .delete()
    .eq("ratingId", ratingId)
    .eq("userId", userId)
    .select();
  if (error) throw error;
  return data?.length ?? 0;
}

async function createFavorite(favorite) {
  const { data, error } = await supabase.from("favorites").insert(favorite).select().maybeSingle();
  if (error) throw error;
  return data;
}

async function deleteFavorite(userId, spaceId) {
  const { error } = await supabase
    .from("favorites")
    .delete()
    .eq("userId", userId)
    .eq("spaceId", spaceId);
  if (error) throw error;
}

async function createSpotSuggestion(suggestion) {
  const { data, error } = await supabase
    .from("spotSuggestions")
    .insert(suggestion)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data;
}

/**
 * Sets one student's like (1) or dislike (-1) on a rating, replacing any vote
 * they already gave it.
 */
async function upsertRatingVote(vote) {
  const { data, error } = await supabase
    .from("ratingVotes")
    .upsert(vote, { onConflict: "ratingId,userId" })
    .select()
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** All spot suggestions, newest first. */
async function getAllSpotSuggestions() {
  const { data, error } = await supabase
    .from("spotSuggestions")
    .select("*")
    .order("createdAt", { ascending: false });
  if (error) throw error;
  return data;
}

/** One spot suggestion, or null. */
async function getSpotSuggestionById(id) {
  const { data, error } = await supabase.from("spotSuggestions").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

/** Deletes a spot suggestion. Its votes go with it. */
async function deleteSpotSuggestion(id) {
  const { error } = await supabase.from("spotSuggestions").delete().eq("id", id);
  if (error) throw error;
}

// --- Rating comments -------------------------------------------------------

/** A rating's comments that haven't been deleted, oldest first. */
async function getCommentsByRatingId(ratingId) {
  const { data, error } = await supabase
    .from("ratingComments")
    .select("*")
    .eq("ratingId", ratingId)
    .is("deletedAt", null)
    .order("createdAt", { ascending: true });
  if (error) throw error;
  return data;
}

async function getCommentById(id) {
  const { data, error } = await supabase.from("ratingComments").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

async function createComment(comment) {
  const { data, error } = await supabase.from("ratingComments").insert(comment).select().maybeSingle();
  if (error) throw error;
  return data;
}

async function updateComment(id, changes) {
  const { data, error } = await supabase
    .from("ratingComments")
    .update(changes)
    .eq("id", id)
    .select()
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Every vote on one comment, so the service can count them. */
async function getCommentVotesByCommentId(commentId) {
  const { data, error } = await supabase.from("ratingCommentVotes").select("*").eq("commentId", commentId);
  if (error) throw error;
  return data;
}

/** One student's votes on the given comments. */
async function getCommentVotesByUserId(userId, commentIds) {
  if (commentIds.length === 0) return [];
  const { data, error } = await supabase
    .from("ratingCommentVotes")
    .select("*")
    .eq("userId", userId)
    .in("commentId", commentIds);
  if (error) throw error;
  return data;
}

/** Sets one student's like (1) or dislike (-1) on a comment. */
async function upsertCommentVote(vote) {
  const { data, error } = await supabase
    .from("ratingCommentVotes")
    .upsert(vote, { onConflict: "commentId,userId" })
    .select()
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function deleteCommentVote(commentId, userId) {
  const { error } = await supabase
    .from("ratingCommentVotes")
    .delete()
    .eq("commentId", commentId)
    .eq("userId", userId);
  if (error) throw error;
}

module.exports = {
  getAllLocationHours,
  getUserByEmail,
  getUserNamesByIds,
  updateUser,
  getAllLocations,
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

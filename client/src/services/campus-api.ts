// Loads the app's campus data (locations, spaces, ratings) from the REST API.

import { setCategories } from '@/data/categories';
import { setLocations } from '@/data/locations';
import { setInitialRatings } from '@/data/ratings';
import { setSpaces } from '@/data/spaces';
import { authFetchJson, fetchJson } from '@/services/api-client';
import { fetchLocations } from '@/services/locations-api';
import type {
  Category,
  Favorites,
  Location,
  NewRatingInput,
  NoiseLevel,
  Rating,
  RatingChanges,
  Space,
  SpotSuggestion,
  User,
} from '@/types';

/** A space as the server sends it: no rating yet means no current noise level. */
export type ApiSpace = Omit<Space, 'image' | 'currentNoiseLevel'> & {
  image?: string | null;
  currentNoiseLevel: NoiseLevel | null;
};

/** A location as the server sends it, with its spaces (and floors) nested inside. */
export type ApiLocation = Location & { spaces?: ApiSpace[]; floors?: unknown[] };

// Writes send the logged-in student's access token (authFetchJson); the
// server takes the student from the token, not from the body.

const JSON_HEADERS = { 'Content-Type': 'application/json' };

/** Updates your own account fields via PATCH /api/users/:id. */
export function updateUser(id: number, changes: Partial<User>): Promise<User> {
  return authFetchJson<User>(`/api/users/${id}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(changes),
  });
}

/** Fetches every rating from GET /api/ratings. */
export function fetchRatings(): Promise<Rating[]> {
  return fetchJson<Rating[]>('/api/ratings');
}

/** Fetches every category from GET /api/reference/categories. */
export function fetchCategories(): Promise<Category[]> {
  return fetchJson<Category[]>('/api/reference/categories');
}

/** Saves a new rating for the logged-in student via POST /api/ratings (server fills in id and createdAt). */
export function submitRating(rating: NewRatingInput): Promise<Rating> {
  return authFetchJson<Rating>('/api/ratings', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(rating),
  });
}

/** Edits one of your ratings via PATCH /api/ratings/:id, sending only the changed fields. */
export function updateRating(id: number, changes: RatingChanges): Promise<Rating> {
  return authFetchJson<Rating>(`/api/ratings/${id}`, {
    method: 'PATCH',
    headers: JSON_HEADERS,
    body: JSON.stringify(changes),
  });
}

/** Deletes one of your ratings via DELETE /api/ratings/:id. */
export function deleteRating(id: number): Promise<void> {
  return authFetchJson<void>(`/api/ratings/${id}`, { method: 'DELETE' });
}

/** One row of the ratingVotes table: a student's upvote on a rating. */
export interface RatingVote {
  ratingId: number;
  userId: number;
  createdAt: string;
}

/** Fetches the rating ids the logged-in student has upvoted via GET /api/ratings/votes/mine. */
export function fetchMyRatingVotes(): Promise<RatingVote[]> {
  return authFetchJson<RatingVote[]>('/api/ratings/votes/mine');
}

/** Upvotes a rating via POST /api/ratings/:id/upvote; returns the rating with its new count. */
export function upvoteRating(id: number): Promise<Rating> {
  return authFetchJson<Rating>(`/api/ratings/${id}/upvote`, { method: 'POST' });
}

/** Removes your upvote via DELETE /api/ratings/:id/upvote; returns the rating with its new count. */
export function removeRatingUpvote(id: number): Promise<Rating> {
  return authFetchJson<Rating>(`/api/ratings/${id}/upvote`, { method: 'DELETE' });
}

/** Fetches a student's favorites from GET /api/favorites/user/:userId. */
export function fetchFavorites(userId: number): Promise<Favorites[]> {
  return fetchJson<Favorites[]>(`/api/favorites/user/${userId}`);
}

/** Favorites a space for the logged-in student via POST /api/favorites. */
export function createFavorite(spaceId: number): Promise<Favorites> {
  return authFetchJson<Favorites>('/api/favorites', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify({ spaceId }),
  });
}

/** Removes one of your favorites via DELETE /api/favorites/:userId/:spaceId. */
export function deleteFavorite(userId: number, spaceId: number): Promise<void> {
  return authFetchJson<void>(`/api/favorites/${userId}/${spaceId}`, { method: 'DELETE' });
}

/** The fields needed to create a spot suggestion (server fills in the rest). */
export type NewSpotSuggestionInput = Pick<SpotSuggestion, 'locationId' | 'name' | 'description' | 'type'>;

/** Saves a spot suggestion from the logged-in student via POST /api/suggestions. */
export function createSpotSuggestion(suggestion: NewSpotSuggestionInput): Promise<SpotSuggestion> {
  return authFetchJson<SpotSuggestion>('/api/suggestions', {
    method: 'POST',
    headers: JSON_HEADERS,
    body: JSON.stringify(suggestion),
  });
}

/**
 * Pulls the spaces out of the server's location response and adapts them to
 * the client's Space type:
 *  - the server reports `currentNoiseLevel: null` for a space nobody has rated;
 *    the UI always needs a level, so it falls back to the typical `noiseLevel`;
 *  - a space image is a URL string in the database, turned into an image source.
 */
export function spacesFromLocations(locations: ApiLocation[]): Space[] {
  return locations.flatMap((location) =>
    (location.spaces ?? []).map(({ image, currentNoiseLevel, ...space }) => ({
      ...space,
      currentNoiseLevel: currentNoiseLevel ?? space.noiseLevel,
      ...(image ? { image: { uri: image } } : {}),
    })),
  );
}

/**
 * Replaces the bundled locations, spaces, and ratings with the server's data.
 *
 * All-or-nothing on purpose: the server's ids do not line up with the bundled
 * data's ids, so keeping, say, bundled spaces next to server locations would
 * show spaces and ratings under the wrong buildings. If any request fails,
 * nothing is replaced and the app runs entirely on bundled data.
 *
 * Must run before <AppProvider> mounts, since the provider copies the ratings
 * into state when it first renders.
 *
 * @returns 'server' when live data was loaded, 'bundled' when it fell back.
 */
export async function loadCampusData(): Promise<'server' | 'bundled'> {
  try {
    const [locations, ratings, categories] = await Promise.all([
      fetchLocations() as Promise<ApiLocation[]>,
      fetchRatings(),
      fetchCategories(),
    ]);

    const spaces = spacesFromLocations(locations);
    setLocations(locations.map(({ spaces: _spaces, floors: _floors, ...location }) => location));
    setSpaces(spaces);
    setInitialRatings(ratings);
    setCategories(categories);
    return 'server';
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`Campus data server unavailable (${reason}); using bundled data.`);
    return 'bundled';
  }
}

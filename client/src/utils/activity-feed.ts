// Builds the Home screen's live activity feed from real ratings.

import type { ActivityFeedItem, Location, Rating, Space } from '@/types';
import { visitLabel } from '@/utils/rating-time';

/** How many feed rows Home shows. */
export const FEED_LIMIT = 10;

interface FeedLookup {
  /** The spaces to name each rating's place (from the app's loaded data). */
  spaces: Space[];
  /** The buildings those spaces are in. */
  locations: Location[];
  /** The current time, in ms; passed in so the result is predictable in tests. */
  now: number;
  /** The most rows to return. Defaults to FEED_LIMIT. */
  limit?: number;
}

/**
 * "4/5 stars · 40% full", plus the student's note when there is one. Starts
 * with "For 9:30 AM" when the rating describes an earlier time than it was posted.
 */
export function feedMessage(rating: Rating): string {
  const visit = visitLabel(rating);
  const summary = `${visit ? `${visit} · ` : ''}${rating.numStars}/5 stars · ${rating.crowdRating}% full`;
  const note = rating.description?.trim();
  return note ? `${summary} · “${note}”` : summary;
}

/**
 * Turns ratings into feed rows, newest first: which space and building, the
 * stars, crowd and note, the noise level, and how long ago. Ratings for a
 * space the app doesn't know are skipped. Authors are never shown.
 */
export function buildActivityFeed(ratings: Rating[], { spaces, locations, now, limit = FEED_LIMIT }: FeedLookup): ActivityFeedItem[] {
  const spaceById = new Map(spaces.map((space) => [space.id, space]));
  const locationById = new Map(locations.map((location) => [location.id, location]));

  return [...ratings]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .flatMap((rating) => {
      const space = spaceById.get(rating.spaceId);
      if (!space) return [];
      const building = locationById.get(space.locationId);
      const item: ActivityFeedItem = {
        id: `rating-${rating.id}`,
        ratingId: rating.id,
        locationId: String(space.locationId),
        locationName: building ? `${space.name} · ${building.name}` : space.name,
        ...(rating.title?.trim() ? { title: rating.title.trim() } : {}),
        ...(rating.editedAt ? { edited: true } : {}),
        message: feedMessage(rating),
        noise: rating.perceivedNoise,
        minutesAgo: Math.max(0, Math.floor((now - new Date(rating.createdAt).getTime()) / 60000)),
      };
      return [item];
    })
    .slice(0, limit);
}

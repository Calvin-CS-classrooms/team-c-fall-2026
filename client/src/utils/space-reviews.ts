// Star averages and review lists for spaces and buildings.

import type { Rating } from '@/types';

export interface RatingSummary {
  /** Average stars, rounded to one decimal; 0 when there are no ratings. */
  average: number;
  /** How many ratings the average is based on. */
  count: number;
}

/** The average stars of the given ratings, each rating counting once. */
export function summarizeRatings(ratings: Rating[]): RatingSummary {
  if (ratings.length === 0) return { average: 0, count: 0 };
  const total = ratings.reduce((sum, rating) => sum + rating.numStars, 0);
  return { average: Math.round((total / ratings.length) * 10) / 10, count: ratings.length };
}

/** A space's ratings, newest first. */
export function reviewsForSpace(ratings: Rating[], spaceId: number): Rating[] {
  return ratings
    .filter((rating) => rating.spaceId === spaceId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/** The summary for every rating in any of the given spaces (e.g. one building's). */
export function summarizeSpaces(ratings: Rating[], spaceIds: number[]): RatingSummary {
  const ids = new Set(spaceIds);
  return summarizeRatings(ratings.filter((rating) => ids.has(rating.spaceId)));
}

/** "4.3 from 12 ratings", "4.0 from 1 rating", or "No ratings yet". */
export function summaryLabel({ average, count }: RatingSummary): string {
  if (count === 0) return 'No ratings yet';
  return `${average.toFixed(1)} from ${count} ${count === 1 ? 'rating' : 'ratings'}`;
}

// Editing your own rating: what changed, when the visit time can still move,
// and how an edit looks before the server confirms it.

import type { NewRatingInput, Rating, RatingChanges } from '@/types';
import { ratingTime } from '@/utils/rating-time';

/** The server only lets a visit time move while the rating is under a day old. */
const TIME_EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Whether the edit form can still change when the student was there: the
 * rating was posted today and less than 24 hours ago, matching the server.
 * The form's time picker works on the day the rating was posted.
 */
export function canChangeVisitTime(rating: Pick<Rating, 'createdAt'>, now: Date): boolean {
  const posted = new Date(rating.createdAt);
  return now.getTime() - posted.getTime() < TIME_EDIT_WINDOW_MS && posted.toDateString() === now.toDateString();
}

/**
 * The fields that differ between a rating and the edit form's values, ready
 * for PATCH. Blank title or tip becomes null (cleared). Without a visit time
 * the visit is the posting time, sent as null; the time is left out entirely
 * when it can no longer change. Empty when nothing changed.
 */
export function ratingChanges(original: Rating, input: NewRatingInput, timeEditable: boolean): RatingChanges {
  const changes: RatingChanges = {};
  if (input.numStars !== original.numStars) changes.numStars = input.numStars;
  if (input.crowdRating !== original.crowdRating) changes.crowdRating = input.crowdRating;
  if (input.perceivedNoise !== original.perceivedNoise) changes.perceivedNoise = input.perceivedNoise;
  if ((input.isAnonymous ?? false) !== Boolean(original.isAnonymous)) changes.isAnonymous = input.isAnonymous ?? false;

  const title = input.title?.trim() || null;
  if (title !== (original.title?.trim() || null)) changes.title = title;
  const description = input.description?.trim() || null;
  if (description !== (original.description?.trim() || null)) changes.description = description;

  if (timeEditable) {
    const visit = input.visitedAt ? new Date(input.visitedAt).getTime() : new Date(original.createdAt).getTime();
    if (visit !== ratingTime(original)) changes.visitedAt = input.visitedAt ?? null;
  }
  return changes;
}

/**
 * The rating as it will look once the server saves the edit, so the app can
 * show it straight away. Anything but anonymity marks it edited.
 */
export function applyRatingChanges(rating: Rating, changes: RatingChanges, now: Date): Rating {
  const { visitedAt, title, description, ...rest } = changes;
  const next: Rating = { ...rating, ...rest };
  if (visitedAt !== undefined) next.visitedAt = visitedAt ?? rating.createdAt;
  if (title !== undefined) next.title = title;
  if (description !== undefined) next.description = description ?? '';
  if (Object.keys(changes).some((field) => field !== 'isAnonymous')) next.editedAt = now.toISOString();
  return next;
}

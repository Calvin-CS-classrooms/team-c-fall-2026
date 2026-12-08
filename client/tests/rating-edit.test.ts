// Tests the helpers behind editing your own rating.
import type { Rating } from '@/types';
import { applyRatingChanges, canChangeVisitTime, ratingChanges } from '@/utils/rating-edit';

const posted = new Date(2026, 11, 7, 14, 0);
const rating: Rating = {
  id: 7,
  userId: 1,
  spaceId: 3,
  createdAt: posted.toISOString(),
  visitedAt: posted.toISOString(),
  numStars: 4,
  crowdRating: 40,
  perceivedNoise: 'lowBuzz',
  description: 'Fireplace was nice.',
  numUpvotes: 2,
  isAnonymous: false,
  title: 'Cozy',
};
const unchanged = {
  spaceId: 3,
  numStars: 4,
  crowdRating: 40,
  perceivedNoise: 'lowBuzz' as const,
  description: 'Fireplace was nice.',
  isAnonymous: false,
  title: 'Cozy',
};

describe('canChangeVisitTime', () => {
  it('allows it later the same day', () => {
    expect(canChangeVisitTime(rating, new Date(2026, 11, 7, 23, 0))).toBe(true);
  });

  it('locks it once the posting day has passed', () => {
    expect(canChangeVisitTime(rating, new Date(2026, 11, 8, 9, 0))).toBe(false);
  });
});

describe('ratingChanges', () => {
  it('is empty when nothing changed', () => {
    expect(ratingChanges(rating, unchanged, true)).toEqual({});
  });

  it('sends only the changed fields, clearing a blanked title', () => {
    expect(ratingChanges(rating, { ...unchanged, numStars: 2, perceivedNoise: 'loud', title: '  ' }, true)).toEqual({
      numStars: 2,
      perceivedNoise: 'loud',
      title: null,
    });
  });

  it('sends a new visit time, and null to go back to the posting time', () => {
    const earlier = new Date(2026, 11, 7, 11, 30).toISOString();
    expect(ratingChanges(rating, { ...unchanged, visitedAt: earlier }, true)).toEqual({ visitedAt: earlier });
    expect(ratingChanges({ ...rating, visitedAt: earlier }, unchanged, true)).toEqual({ visitedAt: null });
  });

  it('leaves the visit time out when it can no longer change', () => {
    expect(ratingChanges({ ...rating, visitedAt: new Date(2026, 11, 7, 11, 30).toISOString() }, unchanged, false)).toEqual(
      {},
    );
  });
});

describe('applyRatingChanges', () => {
  const now = new Date(2026, 11, 7, 16, 0);

  it('applies the edit and marks the rating edited', () => {
    const next = applyRatingChanges(rating, { crowdRating: 90, title: null, description: null, visitedAt: null }, now);

    expect(next).toMatchObject({
      crowdRating: 90,
      title: null,
      description: '',
      visitedAt: rating.createdAt,
      editedAt: now.toISOString(),
      numUpvotes: 2,
    });
  });

  it("doesn't mark a change of anonymity as an edit", () => {
    expect(applyRatingChanges(rating, { isAnonymous: true }, now).editedAt).toBeUndefined();
  });
});

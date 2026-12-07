// Tests star averages and review lists for spaces and buildings (src/utils/space-reviews.ts).

import { reviewsForSpace, summarizeRatings, summarizeSpaces, summaryLabel } from '@/utils/space-reviews';
import type { Rating } from '@/types';

function rating(id: number, spaceId: number, numStars: number, createdAt: string): Rating {
  return {
    id,
    userId: 1,
    spaceId,
    createdAt,
    numStars,
    crowdRating: 40,
    perceivedNoise: 'lowBuzz',
    description: '',
    numUpvotes: 0,
  };
}

const ratings = [
  rating(1, 10, 5, '2026-12-05T10:00:00Z'),
  rating(2, 10, 4, '2026-12-05T12:00:00Z'),
  rating(3, 11, 2, '2026-12-05T11:00:00Z'),
  rating(4, 99, 1, '2026-12-05T09:00:00Z'),
];

describe('summarizeRatings', () => {

  test('averages the stars to one decimal and counts the ratings', () => {
    expect(summarizeRatings(ratings.slice(0, 3))).toEqual({ average: 3.7, count: 3 });
  });

  test('is 0 from 0 when there are no ratings', () => {
    expect(summarizeRatings([])).toEqual({ average: 0, count: 0 });
  });

});

describe('summarizeSpaces', () => {

  test("counts every rating in the building's spaces once, and no others", () => {
    expect(summarizeSpaces(ratings, [10, 11])).toEqual({ average: 3.7, count: 3 });
  });

});

describe('reviewsForSpace', () => {

  test("lists only that space's ratings, newest first", () => {
    expect(reviewsForSpace(ratings, 10).map((r) => r.id)).toEqual([2, 1]);
  });

});

describe('summaryLabel', () => {

  test.each([
    [{ average: 4.25, count: 12 }, '4.3 from 12 ratings'],
    [{ average: 4, count: 1 }, '4.0 from 1 rating'],
    [{ average: 0, count: 0 }, 'No ratings yet'],
  ])('%j -> %s', (summary, label) => {
    expect(summaryLabel(summary)).toBe(label);
  });

});

// Tests the Home screen's live feed, built from real ratings (src/utils/activity-feed.ts).

import { buildActivityFeed, FEED_LIMIT, feedMessage } from '@/utils/activity-feed';
import { formatClockTime } from '@/utils/rating-time';
import type { Location, Rating, Space } from '@/types';

const NOW = new Date('2026-12-05T12:00:00Z').getTime();

const hekman = { id: 2, name: 'Hekman Library' } as Location;
const fifth = { id: 14, locationId: 2, name: 'Hekman Library 5th Floor' } as Space;
const peets = { id: 30, locationId: 13, name: "Peet's Seating" } as Space;

function rating(id: number, spaceId: number, minutesAgo: number, extra: Partial<Rating> = {}): Rating {
  return {
    id,
    userId: 1,
    spaceId,
    createdAt: new Date(NOW - minutesAgo * 60000).toISOString(),
    numStars: 4,
    crowdRating: 40,
    perceivedNoise: 'whisper',
    description: '',
    numUpvotes: 0,
    ...extra,
  };
}

const lookup = { spaces: [fifth, peets], locations: [hekman], now: NOW };

describe('buildActivityFeed', () => {

  test('lists ratings newest first, with the space, building, noise and age', () => {
    const feed = buildActivityFeed([rating(1, 14, 30), rating(2, 14, 5, { perceivedNoise: 'loud' })], lookup);

    expect(feed).toEqual([
      {
        id: 'rating-2',
        ratingId: 2,
        locationId: '2',
        locationName: 'Hekman Library 5th Floor · Hekman Library',
        message: '4/5 stars · 40% full',
        noise: 'loud',
        minutesAgo: 5,
      },
      expect.objectContaining({ id: 'rating-1', minutesAgo: 30 }),
    ]);
  });

  test('shows only the space name when its building is unknown', () => {
    expect(buildActivityFeed([rating(1, 30, 1)], lookup)[0].locationName).toBe("Peet's Seating");
  });

  test('skips ratings for spaces the app does not know', () => {
    expect(buildActivityFeed([rating(1, 999, 1)], lookup)).toEqual([]);
  });

  test(`shows at most ${FEED_LIMIT} ratings`, () => {
    const many = Array.from({ length: FEED_LIMIT + 5 }, (_, index) => rating(index + 1, 14, index));

    expect(buildActivityFeed(many, lookup)).toHaveLength(FEED_LIMIT);
  });

  test('never shows a rating as from the future', () => {
    expect(buildActivityFeed([rating(1, 14, -3)], lookup)[0].minutesAgo).toBe(0);
  });

});

describe('feedMessage', () => {

  test("adds the student's note in quotes", () => {
    expect(feedMessage(rating(1, 14, 0, { description: '  Very quiet ' }))).toBe('4/5 stars · 40% full · “Very quiet”');
  });

  test('leaves out an empty note', () => {
    expect(feedMessage(rating(1, 14, 0, { description: '   ' }))).toBe('4/5 stars · 40% full');
  });

});

describe('titles and visit times in the feed', () => {
  test("puts the student's title on the feed row, trimmed, and leaves it off when blank", () => {
    const [titled, blank] = buildActivityFeed(
      [rating(1, 14, 1, { title: '  Quiet after lunch ' }), rating(2, 14, 2, { title: '  ' })],
      lookup,
    );

    expect(titled.title).toBe('Quiet after lunch');
    expect(blank).not.toHaveProperty('title');
  });

  test('starts the message with the visit time when it is earlier than the post', () => {
    const posted = new Date(NOW).toISOString();
    const visited = new Date(NOW - 3 * 60 * 60000).toISOString();

    expect(feedMessage(rating(1, 14, 0, { createdAt: posted, visitedAt: visited }))).toBe(
      `For ${formatClockTime(Date.parse(visited))} · 4/5 stars · 40% full`,
    );
    expect(feedMessage(rating(1, 14, 0, { createdAt: posted, visitedAt: posted }))).toBe('4/5 stars · 40% full');
  });
});

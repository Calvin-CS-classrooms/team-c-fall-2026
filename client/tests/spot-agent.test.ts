import { locations } from '@/data/locations';
import { spaces } from '@/data/spaces';
import { answerSpotQuery, askSpotAgent } from '@/services/spot-agent';
import type { Rating } from '@/types';

describe('mock spot recommendation agent', () => {
  it('recommends spaces matching every requested attribute and explains why', () => {
    const response = answerSpotQuery('quiet spot', spaces);

    expect(response.exactMatch).toBe(true);
    expect(response.recommendations.length).toBeGreaterThan(0);
    for (const { space, reasons, missing } of response.recommendations) {
      expect(space.currentNoiseLevel === 'whisper' || space.currentNoiseLevel === 'lowBuzz').toBe(true);
      expect(missing).toEqual([]);
      expect(reasons.some((reason) => /noise level/i.test(reason))).toBe(true);
    }
  });

  it('suggests relaxing constraints when nothing matches everything', () => {
    const response = answerSpotQuery('quiet gym with coffee', spaces);

    expect(response.exactMatch).toBe(false);
    expect(response.message).toMatch(/Try relaxing/);
    expect(response.recommendations[0].missing.length).toBeGreaterThan(0);
  });

  it('prompts for more detail when the query has no recognizable needs', () => {
    const response = answerSpotQuery('hello', spaces);

    expect(response.exactMatch).toBe(false);
    expect(response.message).toMatch(/couldn't tell/);
  });

  it('returns at most three exact matches', () => {
    const response = answerSpotQuery('somewhere quiet', spaces);

    expect(response.exactMatch).toBe(true);
    expect(response.recommendations.length).toBeLessThanOrEqual(3);
  });

  it('is case-insensitive and keeps the original query text', () => {
    const response = answerSpotQuery('  QUIET Spot ', spaces);

    expect(response.query).toBe('  QUIET Spot ');
    expect(response.message).toMatch(/quiet/);
  });

  it('handles an empty space list without crashing', () => {
    expect(answerSpotQuery('hello', []).recommendations).toEqual([]);
  });

  it('matches multiple criteria at once (quiet + study)', () => {
    const response = answerSpotQuery('quiet study spot', spaces);
    expect(response.exactMatch).toBe(true);
    for (const { space, reasons } of response.recommendations) {
      expect(space.categoryId).toBe(1);
      expect(space.currentNoiseLevel === 'whisper' || space.currentNoiseLevel === 'lowBuzz').toBe(true);
      expect(reasons.some((reason) => /Built for studying/i.test(reason))).toBe(true);
    }
  });

  it('ranks exact matches by overall rating', () => {
    const response = answerSpotQuery('quiet', spaces);
    const ratings = response.recommendations.map(({ space }) => space.overallRating);
    const sorted = [...ratings].sort((a, b) => b - a);
    expect(ratings).toEqual(sorted);
  });

  it('returns the closest match with missing criteria when nothing is exact', () => {
    // No space is both food/coffee (category 2) and a workout spot (category 3),
    // so nothing matches exactly.
    const response = answerSpotQuery('coffee gym', spaces);
    expect(response.exactMatch).toBe(false);
    expect(response.recommendations.length).toBeGreaterThan(0);
    // Every returned recommendation should still meet at least one criterion.
    for (const { missing } of response.recommendations) {
      expect(missing.length).toBeLessThan(2);
    }
  });

  it('recognizes "near" a building and puts spots inside it first', () => {
    const response = answerSpotQuery('somewhere quiet near the greenhouse', spaces);
    expect(response.exactMatch).toBe(true);
    // The Greenhouse's own space first, then neighbours within NEAR_METERS.
    expect(response.recommendations[0].space.locationId).toBe(6);
    expect(response.recommendations[0].reasons).toContain('In DeVries Greenhouse Lounge');
    for (const { reasons } of response.recommendations) {
      expect(reasons.some((reason) => /^(In|About \d+ m from) DeVries Greenhouse Lounge$/.test(reason))).toBe(true);
    }
  });

  it('falls back to top-rated spots for an unrecognized query', () => {
    const response = answerSpotQuery('zzz nonsense', spaces);
    expect(response.exactMatch).toBe(false);
    expect(response.recommendations.length).toBeGreaterThan(0);
    const ratings = response.recommendations.map(({ space }) => space.overallRating);
    const sorted = [...ratings].sort((a, b) => b - a);
    expect(ratings).toEqual(sorted);
  });
});

describe('spot agent tags, hours and places', () => {
  // Wednesday 9 Dec 2026, 11 PM: Hekman Library has closed (10 PM), North Hall is open until 1 AM.
  const lateWednesday = new Date(2026, 11, 9, 23, 0);

  it('understands "What\'s here" tags like whiteboards and group rooms', () => {
    const response = answerSpotQuery('group room with whiteboards', spaces);
    expect(response.exactMatch).toBe(true);
    for (const { reasons, missing } of response.recommendations) {
      expect(missing).toEqual([]);
      expect(reasons.some((reason) => /Whiteboards/.test(reason))).toBe(true);
    }
  });

  it('checks real opening hours for "open now"', () => {
    const response = answerSpotQuery('quiet spot open now', spaces, { locations, now: lateWednesday });
    expect(response.exactMatch).toBe(true);
    for (const { space, reasons } of response.recommendations) {
      expect(space.locationId).not.toBe(1); // Hekman is closed
      expect(reasons.some((reason) => /^Open · closes/.test(reason))).toBe(true);
    }
  });

  it('shows hours as a detail when the student did not ask about them', () => {
    const response = answerSpotQuery('quiet in hekman', spaces, { locations, now: lateWednesday });
    expect(response.recommendations[0].details[0]).toMatch(/^Closed · opens/);
  });

  it('limits answers to a building named in the question', () => {
    const response = answerSpotQuery('quiet spot in hekman', spaces, { locations });
    expect(response.exactMatch).toBe(true);
    for (const { space, reasons } of response.recommendations) {
      expect(space.locationId).toBe(1);
      expect(reasons).toContain('In Hekman Library');
    }
  });

  it('treats "coffee" as food or coffee anywhere, not only Peet\'s', () => {
    const response = answerSpotQuery('coffee', spaces, { locations });
    expect(response.message).toMatch(/\(food or coffee\)/);
  });

  it('counts Wi-Fi and outlets as everywhere on campus', () => {
    const response = answerSpotQuery('quiet spot with outlets', spaces);
    expect(response.exactMatch).toBe(true);
    expect(response.recommendations[0].reasons).toContain('Wi-Fi and outlets (campus-wide)');
  });

  it('explains picks with recent crowds, the rating and the newest comment', () => {
    const now = new Date(2026, 11, 9, 14, 0);
    const minutesBefore = (minutes: number) => new Date(now.getTime() - minutes * 60000).toISOString();
    const ratings = [
      { id: 1, spaceId: 13, createdAt: minutesBefore(10), crowdRating: 20, description: 'Nearly empty and so calm' },
      { id: 2, spaceId: 13, createdAt: minutesBefore(30), crowdRating: 40, description: '' },
      { id: 3, spaceId: 13, createdAt: minutesBefore(300), crowdRating: 90, description: 'Packed earlier' },
    ] as Rating[];
    const response = answerSpotQuery('quiet near the greenhouse', spaces, { locations, ratings, now });
    const greenhouse = response.recommendations.find(({ space }) => space.id === 13);
    expect(greenhouse?.details).toEqual(
      expect.arrayContaining([
        '2 ratings in the last hour, about 30% full',
        'Rated 4.8 / 5 from 3 ratings',
        '“Nearly empty and so calm” (10 min ago)',
      ]),
    );
  });
});

describe('spot agent everyday wording', () => {
  const labelsFor = (question: string) =>
    answerSpotQuery(question, spaces).conversation.criteria.map(({ label }) => label);

  it('finds social spots for "best place to socialize"', () => {
    const response = answerSpotQuery('best place to socialize', spaces);
    expect(response.exactMatch).toBe(true);
    expect(response.message).not.toMatch(/couldn't tell/);
    for (const { space } of response.recommendations) {
      expect(['whisper', 'lowBuzz']).not.toContain(space.currentNoiseLevel);
      expect(space.categoryId).not.toBe(3); // gyms are loud, but not for talking
    }
  });

  it('understands other word forms', () => {
    expect(labelsFor('socializing')).toEqual(['good for talking']);
    expect(labelsFor('studying')).toEqual(['a study spot']);
    expect(labelsFor('quietest spot')).toEqual(['quiet']);
  });

  it('understands everyday phrases', () => {
    expect(labelsFor('where can I lock in for finals')).toEqual(['quiet']);
    expect(labelsFor('somewhere to grab a bite')).toEqual(['food or coffee']);
    expect(labelsFor('chill spot with a couch')).toEqual(['comfy seating']);
    expect(labelsFor('where to play basketball')).toEqual(['a place to work out']);
  });

  it('tells "busy" apart from "not busy"', () => {
    expect(labelsFor('popular place')).toEqual(['lively right now']);
    expect(labelsFor('not too busy place')).toEqual(['not crowded']);
  });

  it('shows the top-rated spots for "best spot on campus"', () => {
    const response = answerSpotQuery('best spot on campus', spaces);
    expect(response.exactMatch).toBe(true);
    expect(response.message).toMatch(/top-rated/);
    expect(response.recommendations).toHaveLength(3);
  });
});

describe('spot agent follow-ups', () => {
  it('refines the last answer with "something quieter"', () => {
    const first = answerSpotQuery('study spot', spaces);
    const next = answerSpotQuery('Something quieter', spaces, { previous: first.conversation });
    expect(next.followUp).toBe(true);
    expect(next.message).toMatch(/^Updated your search \(quiet, a study spot\)/);
    for (const { space } of next.recommendations) {
      expect(space.categoryId).toBe(1);
      expect(['whisper', 'lowBuzz']).toContain(space.currentNoiseLevel);
    }
  });

  it('shows different spots for "show me others"', () => {
    const first = answerSpotQuery('quiet study spot', spaces);
    const shown = first.recommendations.map(({ space }) => space.id);
    const next = answerSpotQuery('Show me others', spaces, { previous: first.conversation });
    expect(next.followUp).toBe(true);
    expect(next.recommendations.length).toBeGreaterThan(0);
    for (const { space } of next.recommendations) expect(shown).not.toContain(space.id);
    // Asking again keeps skipping everything shown so far.
    const third = answerSpotQuery('show me others', spaces, { previous: next.conversation });
    for (const { space } of third.recommendations) {
      expect([...shown, ...next.recommendations.map((item) => item.space.id)]).not.toContain(space.id);
    }
  });

  it('replaces the kind of place when asked for something else instead', () => {
    const first = answerSpotQuery('quiet study spot', spaces);
    const next = answerSpotQuery('what about coffee instead', spaces, { previous: first.conversation });
    const labels = next.conversation.criteria.map(({ label }) => label);
    expect(labels).toEqual(['food or coffee', 'quiet']);
  });

  it('starts over when the question is not a follow-up', () => {
    const first = answerSpotQuery('quiet study spot', spaces);
    const next = answerSpotQuery('coffee', spaces, { previous: first.conversation });
    expect(next.followUp).toBe(false);
    expect(next.conversation.criteria.map(({ key }) => key)).toEqual(['food']);
  });
});

describe('askSpotAgent', () => {
  afterEach(() => jest.useRealTimers());

  it('waits for the simulated delay, then resolves with the same answer as answerSpotQuery', async () => {
    jest.useFakeTimers();
    const onResolve = jest.fn();

    const pending = askSpotAgent('quiet', spaces, { delayMs: 500 }).then(onResolve);
    await jest.advanceTimersByTimeAsync(499);
    expect(onResolve).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(1);
    await pending;
    expect(onResolve).toHaveBeenCalledWith(answerSpotQuery('quiet', spaces));
  });
});

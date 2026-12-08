// Tests the time a rating describes and the form's hour/minute picker (src/utils/rating-time.ts).

import {
  clockTimeFrom,
  dateFromClockTime,
  formatClockTime,
  isEarlierVisit,
  ratingTime,
  visitLabel,
} from '@/utils/rating-time';

const posted = new Date(2026, 11, 7, 15, 20).toISOString();

describe('ratingTime and visit labels', () => {
  test('uses the visit time, or the post time when there is none', () => {
    const visited = new Date(2026, 11, 7, 9, 30).toISOString();

    expect(ratingTime({ createdAt: posted, visitedAt: visited })).toBe(Date.parse(visited));
    expect(ratingTime({ createdAt: posted, visitedAt: null })).toBe(Date.parse(posted));
    expect(ratingTime({ createdAt: posted })).toBe(Date.parse(posted));
  });

  test('labels only visits more than a few minutes before the post', () => {
    const earlier = { createdAt: posted, visitedAt: new Date(2026, 11, 7, 9, 30).toISOString() };
    const now = { createdAt: posted, visitedAt: new Date(2026, 11, 7, 15, 18).toISOString() };

    expect(isEarlierVisit(earlier)).toBe(true);
    expect(visitLabel(earlier)).toBe('For 9:30 AM');
    expect(isEarlierVisit(now)).toBe(false);
    expect(visitLabel(now)).toBeNull();
    expect(visitLabel({ createdAt: posted })).toBeNull();
  });
});

describe('formatClockTime', () => {
  test('uses the 12-hour clock', () => {
    expect(formatClockTime(new Date(2026, 11, 7, 0, 5))).toBe('12:05 AM');
    expect(formatClockTime(new Date(2026, 11, 7, 12, 0))).toBe('12:00 PM');
    expect(formatClockTime(new Date(2026, 11, 7, 21, 45))).toBe('9:45 PM');
  });
});

describe('clock picker', () => {
  test('starts at now, rounded down to five minutes', () => {
    expect(clockTimeFrom(new Date(2026, 11, 7, 15, 23))).toEqual({ hour: 3, minute: 20, pm: true });
    expect(clockTimeFrom(new Date(2026, 11, 7, 0, 4))).toEqual({ hour: 12, minute: 0, pm: false });
  });

  test('turns the picked hour and minute into a time today', () => {
    const today = new Date(2026, 11, 7, 15, 20);

    expect(dateFromClockTime({ hour: 9, minute: 30, pm: false }, today)).toEqual(new Date(2026, 11, 7, 9, 30));
    expect(dateFromClockTime({ hour: 12, minute: 0, pm: false }, today)).toEqual(new Date(2026, 11, 7, 0, 0));
    expect(dateFromClockTime({ hour: 12, minute: 15, pm: true }, today)).toEqual(new Date(2026, 11, 7, 12, 15));
  });
});

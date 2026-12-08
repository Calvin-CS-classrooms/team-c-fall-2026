// Tests deciding whether a building is open at a given time from its
// "HH:MM" opening and closing times, including hours that run past midnight.
import { isLocationOpen, isOpenAt, openStatus, weekSchedule } from '@/utils/hours';

// A local date on Nov 13, 2026 at the given hour and minute.
const at = (hour: number, minute = 0) => new Date(2026, 10, 13, hour, minute);

describe('isOpenAt', () => {
  const daytime = { openingTime: '07:00', closingTime: '22:00' };

  it('is open between opening and closing time', () => {
    expect(isOpenAt(daytime, at(12))).toBe(true);
  });

  it('opens exactly at the opening time and closes exactly at the closing time', () => {
    expect(isOpenAt(daytime, at(7, 0))).toBe(true);
    expect(isOpenAt(daytime, at(6, 59))).toBe(false);
    expect(isOpenAt(daytime, at(21, 59))).toBe(true);
    expect(isOpenAt(daytime, at(22, 0))).toBe(false);
  });

  it('handles hours that run past midnight', () => {
    // Hekman Library: 7:00 AM to 1:00 AM.
    const lateNight = { openingTime: '07:00', closingTime: '01:00' };

    expect(isOpenAt(lateNight, at(23, 30))).toBe(true);
    expect(isOpenAt(lateNight, at(0, 30))).toBe(true);
    expect(isOpenAt(lateNight, at(1, 0))).toBe(false);
    expect(isOpenAt(lateNight, at(4))).toBe(false);
    expect(isOpenAt(lateNight, at(7))).toBe(true);
  });

  it('treats a midnight closing time as the end of the day', () => {
    const untilMidnight = { openingTime: '07:00', closingTime: '00:00' };

    expect(isOpenAt(untilMidnight, at(23, 59))).toBe(true);
    expect(isOpenAt(untilMidnight, at(0, 0))).toBe(false);
    expect(isOpenAt(untilMidnight, at(6))).toBe(false);
  });

  it('treats equal opening and closing times as open all day', () => {
    expect(isOpenAt({ openingTime: '00:00', closingTime: '00:00' }, at(3))).toBe(true);
  });

  it('returns undefined when the hours are missing or malformed', () => {
    expect(isOpenAt(undefined, at(12))).toBeUndefined();
    expect(isOpenAt({ openingTime: '7am', closingTime: '22:00' }, at(12))).toBeUndefined();
  });
});

describe('openStatus with weekly hours', () => {
  // Dec 7, 2026 is a Monday.
  const on = (date: number, hour: number, minute = 0) => new Date(2026, 11, date, hour, minute);
  const academic = {
    hours: undefined as never,
    weeklyHours: [
      ...[1, 2, 3, 4, 5].map((dayOfWeek) => ({ dayOfWeek, opensAt: '07:00', closesAt: '01:00' })),
      { dayOfWeek: 6, opensAt: '07:30', closesAt: '20:00' },
    ],
  };
  const fitness = {
    hours: undefined as never,
    weeklyHours: [
      { dayOfWeek: 1, opensAt: '06:00', closesAt: '09:00' },
      { dayOfWeek: 1, opensAt: '12:00', closesAt: '21:00' },
    ],
  };

  it('is open during a period and says when it closes, even past midnight', () => {
    expect(openStatus(academic, on(7, 10))).toEqual({ state: 'open', label: 'Open · closes 1:00 AM' });
    // 12:30 AM Tuesday still belongs to Monday's 7 AM - 1 AM.
    expect(openStatus(academic, on(8, 0, 30))).toEqual({ state: 'open', label: 'Open · closes 1:00 AM' });
  });

  it('is closed between periods and says when it opens', () => {
    expect(openStatus(academic, on(8, 3))).toEqual({ state: 'closed', label: 'Closed · opens 7:00 AM' });
    expect(openStatus(fitness, on(7, 10))).toEqual({ state: 'closed', label: 'Closed · opens 12:00 PM' });
  });

  it('names the day when it next opens on another day', () => {
    // Sunday 3 PM: academic buildings are closed until Monday.
    expect(openStatus(academic, on(13, 15))).toEqual({ state: 'closed', label: 'Closed · opens Mon 7:00 AM' });
  });

  it('falls back to the single opening time, then to unknown', () => {
    expect(openStatus({ hours: { openingTime: '07:00', closingTime: '22:00' } }, on(7, 12)).state).toBe('open');
    expect(openStatus({ hours: undefined as never, weeklyHours: [] }, on(7, 12))).toEqual({
      state: 'unknown',
      label: 'Hours unknown',
    });
    expect(isLocationOpen({ hours: undefined as never }, on(7, 12))).toBeUndefined();
    expect(isLocationOpen(academic, on(13, 12))).toBe(false);
  });
});

describe('weekSchedule', () => {
  it('lists Monday first, joins split days and marks closed days', () => {
    const schedule = weekSchedule([
      { dayOfWeek: 1, opensAt: '12:00', closesAt: '21:00' },
      { dayOfWeek: 1, opensAt: '06:00', closesAt: '09:00' },
      { dayOfWeek: 6, opensAt: '07:30', closesAt: '20:00' },
    ]);

    expect(schedule.map((row) => row.day)).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
    expect(schedule[0].hours).toBe('6:00 AM – 9:00 AM, 12:00 PM – 9:00 PM');
    expect(schedule[1].hours).toBe('Closed');
    expect(schedule[5].hours).toBe('7:30 AM – 8:00 PM');
  });
});

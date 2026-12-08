// Opening-hours helpers for buildings.

import type { Location, LocationHours, OpeningPeriod } from '@/types';
import { formatClockTime } from '@/utils/rating-time';

// "07:30" -> 450 (minutes after midnight), or undefined when not HH:MM.
function minutesFromTime(time: string | undefined): number | undefined {
  const match = /^(\d{2}):(\d{2})$/.exec(time ?? '');
  if (!match) return undefined;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return undefined;
  return hours * 60 + minutes;
}

/**
 * Whether a building with these hours is open at `date` (local time).
 *
 * Open from the opening time up to, but not including, the closing time. A
 * closing time at or before the opening time means the hours run past
 * midnight (e.g. 07:00-01:00), and equal times mean open all day.
 *
 * @returns true or false, or undefined when the hours are missing or not in HH:MM form.
 */
export function isOpenAt(hours: LocationHours | undefined, date: Date): boolean | undefined {
  const opens = minutesFromTime(hours?.openingTime);
  const closes = minutesFromTime(hours?.closingTime);
  if (opens === undefined || closes === undefined) return undefined;

  const now = date.getHours() * 60 + date.getMinutes();
  if (opens < closes) {
    return now >= opens && now < closes;
  }
  // Runs past midnight (or all day when opens === closes).
  return now >= opens || now < closes;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_MS = 24 * 60 * 60 * 1000;

/** One opening period placed on the calendar. */
interface Interval {
  start: Date;
  end: Date;
}

/**
 * The building's opening periods as real start and end times, from the day
 * before `now` (whose late hours can run past midnight) to a week ahead.
 */
function intervalsAround(periods: OpeningPeriod[], now: Date): Interval[] {
  const intervals: Interval[] = [];
  for (let offset = -1; offset <= 7; offset += 1) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    for (const period of periods) {
      if (period.dayOfWeek !== day.getDay()) continue;
      const opens = minutesFromTime(period.opensAt);
      const closes = minutesFromTime(period.closesAt);
      if (opens === undefined || closes === undefined) continue;
      const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, opens);
      // Closing at or before opening means the next day.
      const end = new Date(day.getFullYear(), day.getMonth(), day.getDate() + (closes <= opens ? 1 : 0), 0, closes);
      intervals.push({ start, end });
    }
  }
  return intervals.sort((a, b) => a.start.getTime() - b.start.getTime());
}

export type OpenState = 'open' | 'closed' | 'unknown';

export interface OpenStatus {
  state: OpenState;
  /** "Open · closes 1:00 AM", "Closed · opens 7:00 AM", "Closed · opens Mon 7:00 AM", or "Hours unknown". */
  label: string;
}

/** "7:00 AM" when it's later today, or "Mon 7:00 AM" when it's another day. */
function openingLabel(time: Date, now: Date): string {
  const sameDay = time.getDate() === now.getDate() && Math.abs(time.getTime() - now.getTime()) < DAY_MS;
  return sameDay ? formatClockTime(time) : `${DAY_NAMES[time.getDay()]} ${formatClockTime(time)}`;
}

/**
 * Whether a building is open at `now`, and when that changes.
 *
 * Uses the building's weekly hours from Calvin. Buildings without them fall
 * back to the older single opening and closing time, and with neither the
 * state is "unknown".
 */
export function openStatus(location: Pick<Location, 'hours' | 'weeklyHours'> | undefined, now: Date): OpenStatus {
  const periods = location?.weeklyHours ?? [];
  if (periods.length === 0) {
    const open = isOpenAt(location?.hours, now);
    if (open === undefined) return { state: 'unknown', label: 'Hours unknown' };
    return open ? { state: 'open', label: 'Open now' } : { state: 'closed', label: 'Closed now' };
  }

  const intervals = intervalsAround(periods, now);
  const current = intervals.filter((interval) => interval.start <= now && now < interval.end);
  if (current.length > 0) {
    const closes = new Date(Math.max(...current.map((interval) => interval.end.getTime())));
    // A building closes within the day, even when that's just after midnight,
    // so the closing time needs no weekday.
    return { state: 'open', label: `Open · closes ${formatClockTime(closes)}` };
  }
  const next = intervals.find((interval) => interval.start > now);
  return { state: 'closed', label: next ? `Closed · opens ${openingLabel(next.start, now)}` : 'Closed' };
}

/** Whether a building is open at `now`, or undefined when its hours are unknown. */
export function isLocationOpen(location: Pick<Location, 'hours' | 'weeklyHours'> | undefined, now: Date): boolean | undefined {
  const { state } = openStatus(location, now);
  return state === 'unknown' ? undefined : state === 'open';
}

export interface DaySchedule {
  /** "Mon" ... "Sun". */
  day: string;
  dayOfWeek: number;
  /** "7:00 AM – 1:00 AM", several periods joined with ", ", or "Closed". */
  hours: string;
}

/** The week's hours, Monday first, for the building page. */
export function weekSchedule(periods: OpeningPeriod[]): DaySchedule[] {
  const clock = (time: string) => {
    const minutes = minutesFromTime(time) ?? 0;
    return formatClockTime(new Date(2026, 0, 1, 0, minutes));
  };
  return [1, 2, 3, 4, 5, 6, 0].map((dayOfWeek) => {
    const today = periods
      .filter((period) => period.dayOfWeek === dayOfWeek)
      .sort((a, b) => a.opensAt.localeCompare(b.opensAt));
    return {
      day: DAY_NAMES[dayOfWeek],
      dayOfWeek,
      hours: today.length ? today.map((period) => `${clock(period.opensAt)} – ${clock(period.closesAt)}`).join(', ') : 'Closed',
    };
  });
}

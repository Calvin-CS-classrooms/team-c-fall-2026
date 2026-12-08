// The time a rating describes, and the hour/minute picker on the rating form.

import type { Rating } from '@/types';

/** The longest rating title, matching the server and the database. */
export const MAX_TITLE_LENGTH = 60;

/** The minute picker's steps: 00, 05, ... 55. */
export const MINUTE_STEP = 5;

/** A visit time this close to posting is "now", so it isn't labelled. */
const SAME_TIME_MS = 5 * 60 * 1000;

/** The time a rating describes: the visit time picked, or when it was posted. */
export function ratingTime(rating: Pick<Rating, 'createdAt' | 'visitedAt'>): number {
  return new Date(rating.visitedAt ?? rating.createdAt).getTime();
}

/** Whether the student rated an earlier time than when they posted. */
export function isEarlierVisit(rating: Pick<Rating, 'createdAt' | 'visitedAt'>): boolean {
  if (!rating.visitedAt) return false;
  return new Date(rating.createdAt).getTime() - ratingTime(rating) > SAME_TIME_MS;
}

/** "9:30 AM" in the phone's time zone. */
export function formatClockTime(time: number | Date): string {
  const date = new Date(time);
  const hour = date.getHours() % 12 || 12;
  const minute = String(date.getMinutes()).padStart(2, '0');
  return `${hour}:${minute} ${date.getHours() < 12 ? 'AM' : 'PM'}`;
}

/** "For 9:30 AM" when the rating describes an earlier time, otherwise null. */
export function visitLabel(rating: Pick<Rating, 'createdAt' | 'visitedAt'>): string | null {
  return isEarlierVisit(rating) ? `For ${formatClockTime(ratingTime(rating))}` : null;
}

/** An hour and minute on the 12-hour clock, as the picker shows it. */
export interface ClockTime {
  /** 1 to 12. */
  hour: number;
  /** 0 to 55, in MINUTE_STEP steps. */
  minute: number;
  pm: boolean;
}

/** The picker's starting value: now, rounded down to the minute step. */
export function clockTimeFrom(date: Date): ClockTime {
  return {
    hour: date.getHours() % 12 || 12,
    minute: Math.floor(date.getMinutes() / MINUTE_STEP) * MINUTE_STEP,
    pm: date.getHours() >= 12,
  };
}

/** The picked time on the same day as `today`. */
export function dateFromClockTime({ hour, minute, pm }: ClockTime, today: Date): Date {
  const date = new Date(today);
  date.setHours((hour % 12) + (pm ? 12 : 0), minute, 0, 0);
  return date;
}

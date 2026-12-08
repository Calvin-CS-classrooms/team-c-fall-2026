// Calvin's posted building hours (fall 2026), for the bundled buildings used
// before the server answers. The server's copy lives in the locationHours
// table (supabase/migrations/20261208_location_hours.sql); keep both in step.
// These are student ID-card access hours. Days are 0 (Sunday) to 6 (Saturday).

import type { OpeningPeriod } from '@/types';

const MON_FRI = [1, 2, 3, 4, 5];
const MON_THU = [1, 2, 3, 4];

const period = (dayOfWeek: number, opensAt: string, closesAt: string): OpeningPeriod => ({
  dayOfWeek,
  opensAt,
  closesAt,
});

/** Academic buildings: 7 AM to 1 AM on weekdays, 7:30 AM to 8 PM Saturday, closed Sunday. */
const ACADEMIC: OpeningPeriod[] = [...MON_FRI.map((day) => period(day, '07:00', '01:00')), period(6, '07:30', '20:00')];

export const WEEKLY_HOURS_BY_BUILDING: Record<string, OpeningPeriod[]> = {
  'Hekman Library': [
    ...MON_THU.map((day) => period(day, '08:00', '22:00')),
    period(5, '08:00', '18:00'),
    period(6, '12:00', '16:00'),
  ],
  'North Hall': ACADEMIC,
  'Covenant Fine Arts Center': ACADEMIC,
  'CFAC Practice Lounges': ACADEMIC,
  'Hiemenga Hall': ACADEMIC,
  'Science Building': ACADEMIC,
  'DeVries Greenhouse Lounge': ACADEMIC,
  'Business Building': [...ACADEMIC, period(0, '13:00', '18:00')],
  'Commons Dining Hall': [
    ...MON_FRI.map((day) => period(day, '07:00', '20:00')),
    period(6, '09:00', '19:00'),
    period(0, '09:00', '19:00'),
  ],
  'Spoelhof Fieldhouse Complex': [
    ...MON_THU.map((day) => period(day, '06:00', '22:00')),
    period(5, '06:00', '20:00'),
    period(6, '09:00', '18:00'),
    period(0, '13:00', '17:00'),
  ],
  'Morren Fitness Center': [
    ...MON_THU.flatMap((day) => [period(day, '06:00', '09:00'), period(day, '12:00', '21:00')]),
    period(5, '06:00', '09:00'),
    period(5, '12:00', '18:30'),
    period(6, '10:00', '16:00'),
    period(0, '13:00', '17:00'),
  ],
  "Peet's Coffee": [...MON_FRI.map((day) => period(day, '07:30', '17:00')), period(6, '09:00', '13:00')],
};

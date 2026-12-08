-- Opening hours for each building, from Calvin's posted schedules (fall 2026).
--
-- Run once in Supabase Dashboard -> SQL Editor -> New query (paste, then Run).
-- Safe to run again: the table is only created once and rows already there
-- are skipped.
--
-- Each row is one opening period: "dayOfWeek" (0 = Sunday ... 6 = Saturday),
-- "opensAt" and "closesAt". A day can have several periods (Morren closes over
-- the late morning). A "closesAt" at or before "opensAt" runs past midnight
-- into the next day (academic buildings: 7:00 AM to 1:00 AM). A day with no
-- rows is closed.
--
-- These are the hours a student can get in with their Calvin ID card:
-- - Academic buildings (North Hall, CFAC, Hiemenga, Science, DeVries, Business):
--   https://calvin.edu/policies/academic-building-access (Business Building
--   also has the Sunday 1-6 PM card access listed there for the School of Business)
-- - Hekman Library: same page (regular semester hours; exam and break weeks
--   differ, see https://libcalendar.calvin.edu/hours)
-- - Spoelhof Fieldhouse Complex: same page (card access hours)
-- - Morren Fitness Center: https://calvin.edu/places/morren-fitness-center
-- - Commons Dining Hall: https://calvin.edu/dining-services/dining-locations-and-hours
-- - Peet's Coffee: https://calvin.edu/places/peets-coffee
-- Update the rows each semester, or when Calvin posts new hours.

create table if not exists "locationHours" (
  id            integer generated always as identity primary key,
  "locationId"  integer not null references locations (id) on delete cascade,
  "dayOfWeek"   smallint not null check ("dayOfWeek" between 0 and 6),
  "opensAt"     time not null,
  "closesAt"    time not null,
  unique ("locationId", "dayOfWeek", "opensAt")
);

-- Only the server (service role) reads it, like every other table.
alter table "locationHours" enable row level security;

insert into "locationHours" ("locationId", "dayOfWeek", "opensAt", "closesAt")
select locations.id, hours.day, hours.opens::time, hours.closes::time
from (values
  ('Hekman Library', 1, '08:00', '22:00'),
  ('Hekman Library', 2, '08:00', '22:00'),
  ('Hekman Library', 3, '08:00', '22:00'),
  ('Hekman Library', 4, '08:00', '22:00'),
  ('Hekman Library', 5, '08:00', '18:00'),
  ('Hekman Library', 6, '12:00', '16:00'),
  ('North Hall', 1, '07:00', '01:00'),
  ('North Hall', 2, '07:00', '01:00'),
  ('North Hall', 3, '07:00', '01:00'),
  ('North Hall', 4, '07:00', '01:00'),
  ('North Hall', 5, '07:00', '01:00'),
  ('North Hall', 6, '07:30', '20:00'),
  ('Covenant Fine Arts Center', 1, '07:00', '01:00'),
  ('Covenant Fine Arts Center', 2, '07:00', '01:00'),
  ('Covenant Fine Arts Center', 3, '07:00', '01:00'),
  ('Covenant Fine Arts Center', 4, '07:00', '01:00'),
  ('Covenant Fine Arts Center', 5, '07:00', '01:00'),
  ('Covenant Fine Arts Center', 6, '07:30', '20:00'),
  ('Hiemenga Hall', 1, '07:00', '01:00'),
  ('Hiemenga Hall', 2, '07:00', '01:00'),
  ('Hiemenga Hall', 3, '07:00', '01:00'),
  ('Hiemenga Hall', 4, '07:00', '01:00'),
  ('Hiemenga Hall', 5, '07:00', '01:00'),
  ('Hiemenga Hall', 6, '07:30', '20:00'),
  ('Science Building', 1, '07:00', '01:00'),
  ('Science Building', 2, '07:00', '01:00'),
  ('Science Building', 3, '07:00', '01:00'),
  ('Science Building', 4, '07:00', '01:00'),
  ('Science Building', 5, '07:00', '01:00'),
  ('Science Building', 6, '07:30', '20:00'),
  ('DeVries Greenhouse Lounge', 1, '07:00', '01:00'),
  ('DeVries Greenhouse Lounge', 2, '07:00', '01:00'),
  ('DeVries Greenhouse Lounge', 3, '07:00', '01:00'),
  ('DeVries Greenhouse Lounge', 4, '07:00', '01:00'),
  ('DeVries Greenhouse Lounge', 5, '07:00', '01:00'),
  ('DeVries Greenhouse Lounge', 6, '07:30', '20:00'),
  ('Business Building', 0, '13:00', '18:00'),
  ('Business Building', 1, '07:00', '01:00'),
  ('Business Building', 2, '07:00', '01:00'),
  ('Business Building', 3, '07:00', '01:00'),
  ('Business Building', 4, '07:00', '01:00'),
  ('Business Building', 5, '07:00', '01:00'),
  ('Business Building', 6, '07:30', '20:00'),
  ('Commons Dining Hall', 0, '09:00', '19:00'),
  ('Commons Dining Hall', 1, '07:00', '20:00'),
  ('Commons Dining Hall', 2, '07:00', '20:00'),
  ('Commons Dining Hall', 3, '07:00', '20:00'),
  ('Commons Dining Hall', 4, '07:00', '20:00'),
  ('Commons Dining Hall', 5, '07:00', '20:00'),
  ('Commons Dining Hall', 6, '09:00', '19:00'),
  ('Spoelhof Fieldhouse Complex', 0, '13:00', '17:00'),
  ('Spoelhof Fieldhouse Complex', 1, '06:00', '22:00'),
  ('Spoelhof Fieldhouse Complex', 2, '06:00', '22:00'),
  ('Spoelhof Fieldhouse Complex', 3, '06:00', '22:00'),
  ('Spoelhof Fieldhouse Complex', 4, '06:00', '22:00'),
  ('Spoelhof Fieldhouse Complex', 5, '06:00', '20:00'),
  ('Spoelhof Fieldhouse Complex', 6, '09:00', '18:00'),
  ('Morren Fitness Center', 0, '13:00', '17:00'),
  ('Morren Fitness Center', 1, '06:00', '09:00'),
  ('Morren Fitness Center', 1, '12:00', '21:00'),
  ('Morren Fitness Center', 2, '06:00', '09:00'),
  ('Morren Fitness Center', 2, '12:00', '21:00'),
  ('Morren Fitness Center', 3, '06:00', '09:00'),
  ('Morren Fitness Center', 3, '12:00', '21:00'),
  ('Morren Fitness Center', 4, '06:00', '09:00'),
  ('Morren Fitness Center', 4, '12:00', '21:00'),
  ('Morren Fitness Center', 5, '06:00', '09:00'),
  ('Morren Fitness Center', 5, '12:00', '18:30'),
  ('Morren Fitness Center', 6, '10:00', '16:00'),
  ('Peet''s Coffee', 1, '07:30', '17:00'),
  ('Peet''s Coffee', 2, '07:30', '17:00'),
  ('Peet''s Coffee', 3, '07:30', '17:00'),
  ('Peet''s Coffee', 4, '07:30', '17:00'),
  ('Peet''s Coffee', 5, '07:30', '17:00'),
  ('Peet''s Coffee', 6, '09:00', '13:00')
) as hours (building, day, opens, closes)
join locations on locations.name = hours.building
on conflict ("locationId", "dayOfWeek", "opensAt") do nothing;

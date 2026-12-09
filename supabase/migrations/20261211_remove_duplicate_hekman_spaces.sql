-- Removes two Hekman Library spaces that repeat other ones:
--   "Hekman Basement Lounge" (same area as "Hekman Library Basement 1st Floor")
--   "Hekman Commons Seating" (same area as "Hekman Library Student Commons 2nd Floor")
-- Pins on them are removed first. This permanently deletes them.
-- Safe to run again: nothing happens once they are gone.

delete from favorites
where "spaceId" in (
  select id from spaces where name in ('Hekman Basement Lounge', 'Hekman Commons Seating')
);

delete from spaces
where name in ('Hekman Basement Lounge', 'Hekman Commons Seating');

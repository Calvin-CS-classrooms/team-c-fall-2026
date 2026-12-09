-- Names the two lowest Hekman Library spaces by floor, so students can tell
-- them apart: "Basement 1st Floor" and "Student Commons 2nd Floor".
--
-- Run once in Supabase Dashboard -> SQL Editor -> New query (paste, then Run).
-- Safe to run again: it only renames rows that still have the old names. No
-- rows are deleted; ratings stay attached because they point at the space id.

update spaces
set name = 'Hekman Library Basement 1st Floor'
where name = 'Hekman Library Basement';

update spaces
set name = 'Hekman Library Student Commons 2nd Floor'
where name = 'Hekman Library Student Commons';

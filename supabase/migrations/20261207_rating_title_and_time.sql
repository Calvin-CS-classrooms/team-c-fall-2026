-- A title and a "when were you there" time for each rating.
--
-- Run once in Supabase Dashboard -> SQL Editor -> New query (paste, then Run).
-- Safe to run again: every change checks whether it is already there.
--
-- 1. ratings.title is an optional short headline (up to 60 characters) shown
--    in the live activity feed.
-- 2. ratings."visitedAt" is the time the rating describes. It equals
--    "createdAt" when the student rated the space as it is now, and is earlier
--    when they rated an earlier time today. Older ratings have it null, which
--    means the same as "createdAt".

alter table ratings
  add column if not exists title varchar(60);

alter table ratings
  add column if not exists "visitedAt" timestamptz;

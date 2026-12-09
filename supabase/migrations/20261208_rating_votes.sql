-- Lets students upvote ratings, including their own.
--
-- Run once in Supabase Dashboard -> SQL Editor -> New query (paste, then Run).
-- Safe to run again: the table and index are only created if they are missing.
--
-- "ratingVotes" logs one row per student per rating. The composite primary key
-- ("ratingId", "userId") is what restricts a student to a single upvote on a
-- rating: a second insert for the same pair is refused by the database.
--
-- ratings."numUpvotes" stays the public count. The business logic layer
-- (server/services/campus-service.js) adds a row here and increments the count
-- together, and removes the row and decrements it when a student un-upvotes.

create table if not exists "ratingVotes" (
  "ratingId"   integer not null references ratings (id) on delete cascade,
  "userId"     integer not null references users (id) on delete cascade,
  "createdAt"  timestamptz not null default now(),
  primary key ("ratingId", "userId")
);

-- Postgres does not index foreign keys automatically; the repository filters
-- by "userId" to find which ratings a student has upvoted.
create index if not exists "ratingVotes_userId_idx" on "ratingVotes" ("userId");

-- The Express server uses the service role key, which bypasses RLS. Enabling
-- RLS with no policies blocks direct access with the public anon key, so all
-- reads and writes go through the REST API.
alter table "ratingVotes" enable row level security;

-- Bring the stored counts in line with any votes that already exist (e.g. if
-- the table was filled in by hand). Ratings with no votes keep their count.
update ratings r
set "numUpvotes" = (select count(*) from "ratingVotes" v where v."ratingId" = r.id)
where exists (select 1 from "ratingVotes" v where v."ratingId" = r.id);

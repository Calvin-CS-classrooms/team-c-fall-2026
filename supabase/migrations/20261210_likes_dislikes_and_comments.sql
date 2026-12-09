-- Likes and dislikes on ratings, and comments on ratings (which can be liked
-- and disliked too).
--
-- Run once in Supabase Dashboard -> SQL Editor -> New query (paste, then Run).
-- Safe to run again: columns, tables and indexes are only added if missing.
-- Nothing is deleted; existing Helpful votes become likes.

-- Ratings ------------------------------------------------------------------

-- 1 = like, -1 = dislike. Existing rows were Helpful upvotes, so they are likes.
alter table "ratingVotes"
  add column if not exists vote smallint not null default 1 check (vote in (1, -1));

-- "numUpvotes" stays the like count; these are the dislike and comment counts.
alter table ratings
  add column if not exists "numDownvotes" integer not null default 0 check ("numDownvotes" >= 0),
  add column if not exists "numComments" integer not null default 0 check ("numComments" >= 0);

-- Comments -----------------------------------------------------------------

create table if not exists "ratingComments" (
  id              integer generated always as identity primary key,
  "ratingId"      integer not null references ratings (id) on delete cascade,
  -- Null after the author deletes their account; the comment stays as anonymous.
  "userId"        integer references users (id) on delete set null,
  body            varchar(500) not null check (length(trim(body)) > 0),
  "isAnonymous"   boolean not null default false,
  "createdAt"     timestamptz not null default now(),
  -- When the author last changed the text; null if never edited.
  "editedAt"      timestamptz,
  -- When the author deleted it. Deleted comments are hidden, not removed.
  "deletedAt"     timestamptz,
  "numUpvotes"    integer not null default 0 check ("numUpvotes" >= 0),
  "numDownvotes"  integer not null default 0 check ("numDownvotes" >= 0)
);

create index if not exists "ratingComments_ratingId_idx" on "ratingComments" ("ratingId");

-- One like or dislike per student per comment.
create table if not exists "ratingCommentVotes" (
  "commentId"  integer not null references "ratingComments" (id) on delete cascade,
  "userId"     integer not null references users (id) on delete cascade,
  vote         smallint not null check (vote in (1, -1)),
  "createdAt"  timestamptz not null default now(),
  primary key ("commentId", "userId")
);

create index if not exists "ratingCommentVotes_userId_idx" on "ratingCommentVotes" ("userId");

-- The Express server uses the service role key, which bypasses RLS. Enabling
-- RLS with no policies blocks direct access with the public anon key.
alter table "ratingComments" enable row level security;
alter table "ratingCommentVotes" enable row level security;

-- Bring the stored counts in line with the votes that already exist.
update ratings r
set "numUpvotes" = (select count(*) from "ratingVotes" v where v."ratingId" = r.id and v.vote = 1),
    "numDownvotes" = (select count(*) from "ratingVotes" v where v."ratingId" = r.id and v.vote = -1);

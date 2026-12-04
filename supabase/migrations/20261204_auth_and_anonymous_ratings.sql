-- Real accounts and anonymous ratings.
--
-- Run once in Supabase Dashboard -> SQL Editor -> New query (paste, then Run).
-- Safe to run again: every change checks whether it is already there.
--
-- 1. users."authId" links each users row to its Supabase Auth account
--    (auth.users), where Supabase keeps the bcrypt-hashed password. Deleting the
--    Auth account deletes the users row; their ratings stay, as anonymous
--    (ratings."userId" is "on delete set null").
-- 2. ratings."isAnonymous" saves the "post anonymously" choice with each rating.

alter table users
  add column if not exists "authId" uuid unique references auth.users (id) on delete cascade;

alter table ratings
  add column if not exists "isAnonymous" boolean not null default false;

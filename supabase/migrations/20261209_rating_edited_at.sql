-- Lets students edit their own ratings.
--
-- Run once in Supabase Dashboard -> SQL Editor -> New query (paste, then Run).
-- Safe to run again: the column is only added if it is missing.
--
-- ratings."editedAt" is when the author last changed the stars, busyness,
-- noise, title, tip or visit time. It stays null for ratings that were never
-- edited (switching "Post anonymously" doesn't count), and the app shows
-- "Edited" next to ratings that have it.

alter table ratings
  add column if not exists "editedAt" timestamptz;

-- Commons Dining Hall by floor:
--   1st Floor  Johnny's Cave            (new)
--   2nd Floor  Commons Dining           (was "Commons Main Floor")
--   3rd Floor  Commons Upper Crust      (was "Commons Grille Side")
-- Renames keep each space's id, so its ratings stay with it. Nothing is deleted.
-- Safe to run again.

update floors set name = '2nd Floor'
where name = 'Main Floor'
  and "locationId" = (select id from locations where lower(name) = lower('Commons Dining Hall'));

update floors set name = '3rd Floor'
where name = 'Grille Side'
  and "locationId" = (select id from locations where lower(name) = lower('Commons Dining Hall'));

update spaces set name = 'Commons Dining 2nd Floor'
where name = 'Commons Main Floor';

update spaces set name = 'Commons Upper Crust 3rd Floor',
  description = 'Upper Crust on the third floor of Commons.'
where name = 'Commons Grille Side';

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, '1st Floor', 'social'
from locations l
where lower(l.name) = lower('Commons Dining Hall')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('1st Floor'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Johnny''s Cave 1st Floor', 'Johnny''s Cave, on the first floor of Commons.', 'social', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('1st Floor')
join categories c on lower(c.name) = lower('Social')
where lower(l.name) = lower('Commons Dining Hall')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Johnny''s Cave 1st Floor'));

-- Adds the 1st and 2nd floors of Common's Annex, with one space on each, so
-- students can rate them. The building already exists; nothing is changed or
-- deleted. Does nothing where the building is missing. Safe to run again.

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, '1st Floor', 'lowBuzz'
from locations l
where l.name = 'Common''s Annex'
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('1st Floor'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, '2nd Floor', 'lowBuzz'
from locations l
where l.name = 'Common''s Annex'
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('2nd Floor'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Common''s Annex 1st Floor', 'The first floor of Common''s Annex.', 'lowBuzz', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('1st Floor')
join categories c on lower(c.name) = lower('Social')
where l.name = 'Common''s Annex'
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Common''s Annex 1st Floor'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Common''s Annex 2nd Floor', 'The second floor of Common''s Annex.', 'lowBuzz', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('2nd Floor')
join categories c on lower(c.name) = lower('Social')
where l.name = 'Common''s Annex'
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Common''s Annex 2nd Floor'));

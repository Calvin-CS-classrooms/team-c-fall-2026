-- Gives the Science Building a 1st, 2nd and 3rd floor, with one space on each,
-- so students can rate it. The building had a single floor named "SB 1" and
-- no spaces: that floor is renamed to "1st Floor" (nothing points to it yet),
-- and the 2nd and 3rd floors are added. Nothing is deleted. Does nothing where
-- the building is missing. Safe to run again.

update floors f
set name = '1st Floor'
from locations l
where f."locationId" = l.id
  and l.name = 'Science Building'
  and f.name = 'SB 1'
  and not exists (select 1 from floors x where x."locationId" = l.id and lower(x.name) = lower('1st Floor'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, '1st Floor', 'lowBuzz'
from locations l
where l.name = 'Science Building'
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('1st Floor'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, '2nd Floor', 'lowBuzz'
from locations l
where l.name = 'Science Building'
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('2nd Floor'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, '3rd Floor', 'lowBuzz'
from locations l
where l.name = 'Science Building'
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('3rd Floor'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Science Building 1st Floor', 'The first floor of the Science Building.', 'lowBuzz', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('1st Floor')
join categories c on lower(c.name) = lower('Study')
where l.name = 'Science Building'
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Science Building 1st Floor'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Science Building 2nd Floor', 'The second floor of the Science Building.', 'lowBuzz', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('2nd Floor')
join categories c on lower(c.name) = lower('Study')
where l.name = 'Science Building'
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Science Building 2nd Floor'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Science Building 3rd Floor', 'The third floor of the Science Building.', 'lowBuzz', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('3rd Floor')
join categories c on lower(c.name) = lower('Study')
where l.name = 'Science Building'
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Science Building 3rd Floor'));

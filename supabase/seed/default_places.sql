-- Adds the app's default places (the ones bundled in client/src/data) to Supabase.
--
-- Run once in Supabase Dashboard -> SQL Editor -> New query (paste, then Run).
-- Safe to run again: anything already there (matched by name) is skipped.
-- Nothing is deleted or renamed. If any default space can't be added, the whole
-- script is undone and an error says which one.
--
-- What it adds:
--   - latitude/longitude on locations (the app uses them to detect the building)
--   - the Athletics and Events categories
--   - 6 buildings: Commons Dining Hall, Business Building, Spoelhof Fieldhouse
--     Complex, DeVries Greenhouse Lounge, Morren Fitness Center, Peet's Coffee
--   - their floors and spaces, plus the app's spaces in the 3 buildings already
--     here (Hekman Library, North Hall, and Covenant Fine Arts Center, which the
--     app calls "CFAC Practice Lounges"). Existing Hekman and CFAC floors are
--     reused for the same levels; a "Hekman 5" floor is added.
--
-- Ids are given explicitly (next free id) because these tables have no
-- automatic ids; "overriding system value" also makes it work if they do.

begin;

alter table locations
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;

-- Categories

insert into categories (id, name) overriding system value
select (select coalesce(max(id), 0) + 1 from categories), 'Athletics'
where not exists (select 1 from categories where lower(name) = lower('Athletics'));

insert into categories (id, name) overriding system value
select (select coalesce(max(id), 0) + 1 from categories), 'Events'
where not exists (select 1 from categories where lower(name) = lower('Events'));

-- Buildings (new ones), and coordinates for the ones already here

insert into locations (id, name, image, description, "numFloors", "numSpaces", latitude, longitude) overriding system value
select (select coalesce(max(id), 0) + 1 from locations), 'Hekman Library', 'hekman_library', 'Five levels of study space, from the basement to the quiet upper floors.', 5, 62, 42.9297932, -85.5875716
where not exists (select 1 from locations where lower(name) = lower('Hekman Library'));

update locations set latitude = 42.9297932, longitude = -85.5875716
where lower(name) = lower('Hekman Library') and latitude is null;

insert into locations (id, name, image, description, "numFloors", "numSpaces", latitude, longitude) overriding system value
select (select coalesce(max(id), 0) + 1 from locations), 'Commons Dining Hall', 'dining-hall-min', 'The main dining hall with rotating stations and 300+ seats.', 2, 81, 42.9311663, -85.5871575
where not exists (select 1 from locations where lower(name) = lower('Commons Dining Hall'));

update locations set latitude = 42.9311663, longitude = -85.5871575
where lower(name) = lower('Commons Dining Hall') and latitude is null;

insert into locations (id, name, image, description, "numFloors", "numSpaces", latitude, longitude) overriding system value
select (select coalesce(max(id), 0) + 1 from locations), 'Business Building', 'business-building', 'A renovated study building with bright windows, flexible seating, and quiet rooms for focused work.', 2, 35, null, null
where not exists (select 1 from locations where lower(name) = lower('Business Building'));

insert into locations (id, name, image, description, "numFloors", "numSpaces", latitude, longitude) overriding system value
select (select coalesce(max(id), 0) + 1 from locations), 'North Hall', 'north-hall', 'A quiet academic building with open space after classes and window seats for locking in.', 2, 20, 42.9315271, -85.5887711
where not exists (select 1 from locations where lower(name) = lower('North Hall'));

update locations set latitude = 42.9315271, longitude = -85.5887711
where lower(name) = lower('North Hall') and latitude is null;

insert into locations (id, name, image, description, "numFloors", "numSpaces", latitude, longitude) overriding system value
select (select coalesce(max(id), 0) + 1 from locations), 'Spoelhof Fieldhouse Complex', 'spoelhof-fieldhouse', 'A bright athletics complex with an open atrium, lounge seating, and room to reset between classes.', 2, 48, 42.9331244, -85.5882828
where not exists (select 1 from locations where lower(name) = lower('Spoelhof Fieldhouse Complex'));

update locations set latitude = 42.9331244, longitude = -85.5882828
where lower(name) = lower('Spoelhof Fieldhouse Complex') and latitude is null;

insert into locations (id, name, image, description, "numFloors", "numSpaces", latitude, longitude) overriding system value
select (select coalesce(max(id), 0) + 1 from locations), 'DeVries Greenhouse Lounge', 'devries-greenhouse', 'A small, peaceful greenhouse lounge with plants, daylight, and a limited number of seats.', 2, 12, 42.9309458, -85.5895697
where not exists (select 1 from locations where lower(name) = lower('DeVries Greenhouse Lounge'));

update locations set latitude = 42.9309458, longitude = -85.5895697
where lower(name) = lower('DeVries Greenhouse Lounge') and latitude is null;

insert into locations (id, name, image, description, "numFloors", "numSpaces", latitude, longitude) overriding system value
select (select coalesce(max(id), 0) + 1 from locations), 'Covenant Fine Arts Center', 'cfac-practice-lounges', 'Focused practice lounges with individual nooks, strong outlets, and a warm arts-center atmosphere.', 2, 24, 42.9305561, -85.585893
where not exists (select 1 from locations where lower(name) = lower('Covenant Fine Arts Center'));

update locations set latitude = 42.9305561, longitude = -85.585893
where lower(name) = lower('Covenant Fine Arts Center') and latitude is null;

insert into locations (id, name, image, description, "numFloors", "numSpaces", latitude, longitude) overriding system value
select (select coalesce(max(id), 0) + 1 from locations), 'Morren Fitness Center', 'morren-fitness', 'Cardio, free weights, and group fitness classes for every schedule.', 3, 45, null, null
where not exists (select 1 from locations where lower(name) = lower('Morren Fitness Center'));

insert into locations (id, name, image, description, "numFloors", "numSpaces", latitude, longitude) overriding system value
select (select coalesce(max(id), 0) + 1 from locations), 'Peet''s Coffee', 'peets-coffee', 'Espresso bar and cozy study seating near the commons.', 1, 38, 42.9300963, -85.5875886
where not exists (select 1 from locations where lower(name) = lower('Peet''s Coffee'));

update locations set latitude = 42.9300963, longitude = -85.5875886
where lower(name) = lower('Peet''s Coffee') and latitude is null;

-- Floors (skipped when the building already has a floor with that name)

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Hekman 1 (Basement)', 'lowBuzz'
from locations l
where lower(l.name) = lower('Hekman Library')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Hekman 1 (Basement)'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Hekman 2 (Peets)', 'social'
from locations l
where lower(l.name) = lower('Hekman Library')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Hekman 2 (Peets)'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Hekman 3', 'social'
from locations l
where lower(l.name) = lower('Hekman Library')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Hekman 3'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Hekman 4', 'whisper'
from locations l
where lower(l.name) = lower('Hekman Library')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Hekman 4'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Hekman 5', 'lowBuzz'
from locations l
where lower(l.name) = lower('Hekman Library')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Hekman 5'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, '1st Floor', 'social'
from locations l
where lower(l.name) = lower('Commons Dining Hall')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('1st Floor'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, '2nd Floor', 'social'
from locations l
where lower(l.name) = lower('Commons Dining Hall')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('2nd Floor'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, '3rd Floor', 'loud'
from locations l
where lower(l.name) = lower('Commons Dining Hall')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('3rd Floor'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'First Floor Commons', 'lowBuzz'
from locations l
where lower(l.name) = lower('Business Building')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('First Floor Commons'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Quiet Study Rooms', 'whisper'
from locations l
where lower(l.name) = lower('Business Building')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Quiet Study Rooms'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Classroom Wing', 'whisper'
from locations l
where lower(l.name) = lower('North Hall')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Classroom Wing'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Window Study Area', 'whisper'
from locations l
where lower(l.name) = lower('North Hall')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Window Study Area'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Main Atrium', 'lowBuzz'
from locations l
where lower(l.name) = lower('Spoelhof Fieldhouse Complex')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Main Atrium'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Upper Walkway', 'whisper'
from locations l
where lower(l.name) = lower('Spoelhof Fieldhouse Complex')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Upper Walkway'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Greenhouse Lounge', 'whisper'
from locations l
where lower(l.name) = lower('DeVries Greenhouse Lounge')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Greenhouse Lounge'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Atrium Walkway', 'lowBuzz'
from locations l
where lower(l.name) = lower('DeVries Greenhouse Lounge')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Atrium Walkway'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'CFAC 1', 'lowBuzz'
from locations l
where lower(l.name) = lower('Covenant Fine Arts Center')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('CFAC 1'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Piano Practice Alcove', 'social'
from locations l
where lower(l.name) = lower('Covenant Fine Arts Center')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Piano Practice Alcove'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Main Gym', 'loud'
from locations l
where lower(l.name) = lower('Morren Fitness Center')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Main Gym'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Weight Room', 'loud'
from locations l
where lower(l.name) = lower('Morren Fitness Center')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Weight Room'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Track (Upper Level)', 'lowBuzz'
from locations l
where lower(l.name) = lower('Morren Fitness Center')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Track (Upper Level)'));

insert into floors (id, "locationId", name, "noiseLevel") overriding system value
select (select coalesce(max(id), 0) + 1 from floors), l.id, 'Main Floor', 'lowBuzz'
from locations l
where lower(l.name) = lower('Peet''s Coffee')
  and not exists (select 1 from floors f where f."locationId" = l.id and lower(f.name) = lower('Main Floor'));

-- Spaces (skipped when the building already has a space with that name)

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Hekman Library Basement 1st Floor', 'Individual desks with monitors, gaming PCs and a gaming room, and the CIT department.', 'lowBuzz', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Hekman 1 (Basement)')
join categories c on lower(c.name) = lower('Study')
where lower(l.name) = lower('Hekman Library')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Hekman Library Basement 1st Floor'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Hekman Library Student Commons 2nd Floor', 'Main level with Peet''s Coffee, Commons Square, the CIT help desk, tutoring, and student offices.', 'social', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Hekman 2 (Peets)')
join categories c on lower(c.name) = lower('Study')
where lower(l.name) = lower('Hekman Library')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Hekman Library Student Commons 2nd Floor'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Hekman Library 3rd Floor', 'Reservable study rooms, a fireplace, an open social area, and the Rhetoric Center, Career Center, and Campus Ministries.', 'social', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Hekman 3')
join categories c on lower(c.name) = lower('Study')
where lower(l.name) = lower('Hekman Library')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Hekman Library 3rd Floor'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Hekman Library 4th Floor', 'Seminary carrels and study carrels, the PhD seminary office, and the H. Henry Meeter Center.', 'whisper', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Hekman 4')
join categories c on lower(c.name) = lower('Study')
where lower(l.name) = lower('Hekman Library')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Hekman Library 4th Floor'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Hekman Library 5th Floor', 'Quiet top floor with group tables, study carrels, and whiteboards.', 'lowBuzz', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Hekman 5')
join categories c on lower(c.name) = lower('Study')
where lower(l.name) = lower('Hekman Library')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Hekman Library 5th Floor'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Johnny''s Cave 1st Floor', 'Johnny''s Cave, on the first floor of Commons.', 'social', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('1st Floor')
join categories c on lower(c.name) = lower('Social')
where lower(l.name) = lower('Commons Dining Hall')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Johnny''s Cave 1st Floor'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Commons Dining 2nd Floor', 'Grill, deli, and international stations.', 'social', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('2nd Floor')
join categories c on lower(c.name) = lower('Social')
where lower(l.name) = lower('Commons Dining Hall')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Commons Dining 2nd Floor'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Commons Upper Crust 3rd Floor', 'Upper Crust on the third floor of Commons.', 'loud', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('3rd Floor')
join categories c on lower(c.name) = lower('Social')
where lower(l.name) = lower('Commons Dining Hall')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Commons Upper Crust 3rd Floor'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Business Commons', 'Open tables and window seating for individual work.', 'lowBuzz', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('First Floor Commons')
join categories c on lower(c.name) = lower('Study')
where lower(l.name) = lower('Business Building')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Business Commons'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Business Quiet Rooms', 'Small rooms suited to focused study and group projects.', 'whisper', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Quiet Study Rooms')
join categories c on lower(c.name) = lower('Study')
where lower(l.name) = lower('Business Building')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Business Quiet Rooms'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'North Classroom Wing', 'Open study areas that become especially quiet after classes end.', 'whisper', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Classroom Wing')
join categories c on lower(c.name) = lower('Study')
where lower(l.name) = lower('North Hall')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('North Classroom Wing'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'North Window Study', 'Individual seats with views of campus and nearby trees.', 'whisper', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Window Study Area')
join categories c on lower(c.name) = lower('Study')
where lower(l.name) = lower('North Hall')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('North Window Study'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Spoelhof Main Atrium', 'Open seating beneath the glass roof with steady background activity.', 'lowBuzz', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Main Atrium')
join categories c on lower(c.name) = lower('Athletics')
where lower(l.name) = lower('Spoelhof Fieldhouse Complex')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Spoelhof Main Atrium'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Spoelhof Upper Walkway', 'Quieter overlook seating above the fieldhouse floor.', 'whisper', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Upper Walkway')
join categories c on lower(c.name) = lower('Athletics')
where lower(l.name) = lower('Spoelhof Fieldhouse Complex')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Spoelhof Upper Walkway'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Greenhouse Lounge', 'Quiet armchairs and small tables surrounded by campus greenery.', 'whisper', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Greenhouse Lounge')
join categories c on lower(c.name) = lower('Study')
where lower(l.name) = lower('DeVries Greenhouse Lounge')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Greenhouse Lounge'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Greenhouse Atrium Walkway', 'Sunlit walkway seating overlooking the greenhouse.', 'lowBuzz', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Atrium Walkway')
join categories c on lower(c.name) = lower('Study')
where lower(l.name) = lower('DeVries Greenhouse Lounge')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Greenhouse Atrium Walkway'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'CFAC Practice Lounges', 'Individual carrels and practice nooks for focused work.', 'lowBuzz', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('CFAC 1')
join categories c on lower(c.name) = lower('Study')
where lower(l.name) = lower('Covenant Fine Arts Center')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('CFAC Practice Lounges'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'CFAC Piano Alcove', 'Acoustically separated practice spaces with occasional piano sound.', 'social', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Piano Practice Alcove')
join categories c on lower(c.name) = lower('Study')
where lower(l.name) = lower('Covenant Fine Arts Center')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('CFAC Piano Alcove'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Morren Main Gym', 'Cardio machines and open floor space.', 'loud', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Main Gym')
join categories c on lower(c.name) = lower('Athletics')
where lower(l.name) = lower('Morren Fitness Center')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Morren Main Gym'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Morren Weight Room', 'Free weights and strength machines.', 'loud', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Weight Room')
join categories c on lower(c.name) = lower('Athletics')
where lower(l.name) = lower('Morren Fitness Center')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Morren Weight Room'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Morren Track', 'Walking and running track above the gym floor.', 'lowBuzz', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Track (Upper Level)')
join categories c on lower(c.name) = lower('Athletics')
where lower(l.name) = lower('Morren Fitness Center')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Morren Track'));

insert into spaces (id, "locationId", "categoryId", "floorId", name, description, "noiseLevel", "spotSuggestionId", image) overriding system value
select (select coalesce(max(id), 0) + 1 from spaces), l.id, c.id, f.id, 'Peet''s Seating', 'Counter service with lounge and bar seating.', 'lowBuzz', null, null
from locations l
join floors f on f."locationId" = l.id and lower(f.name) = lower('Main Floor')
join categories c on lower(c.name) = lower('Social')
where lower(l.name) = lower('Peet''s Coffee')
  and not exists (select 1 from spaces s where s."locationId" = l.id and lower(s.name) = lower('Peet''s Seating'));

-- Check every default space is there; otherwise undo everything.
do $$
declare
  missing text;
begin
  select string_agg(e.building || ' / ' || e.space, ', ') into missing
  from (values
    ('Hekman Library', 'Hekman Library Basement 1st Floor'),
    ('Hekman Library', 'Hekman Library Student Commons 2nd Floor'),
    ('Hekman Library', 'Hekman Library 3rd Floor'),
    ('Hekman Library', 'Hekman Library 4th Floor'),
    ('Hekman Library', 'Hekman Library 5th Floor'),
    ('Commons Dining Hall', 'Johnny''s Cave 1st Floor'),
    ('Commons Dining Hall', 'Commons Dining 2nd Floor'),
    ('Commons Dining Hall', 'Commons Upper Crust 3rd Floor'),
    ('Business Building', 'Business Commons'),
    ('Business Building', 'Business Quiet Rooms'),
    ('North Hall', 'North Classroom Wing'),
    ('North Hall', 'North Window Study'),
    ('Spoelhof Fieldhouse Complex', 'Spoelhof Main Atrium'),
    ('Spoelhof Fieldhouse Complex', 'Spoelhof Upper Walkway'),
    ('DeVries Greenhouse Lounge', 'Greenhouse Lounge'),
    ('DeVries Greenhouse Lounge', 'Greenhouse Atrium Walkway'),
    ('Covenant Fine Arts Center', 'CFAC Practice Lounges'),
    ('Covenant Fine Arts Center', 'CFAC Piano Alcove'),
    ('Morren Fitness Center', 'Morren Main Gym'),
    ('Morren Fitness Center', 'Morren Weight Room'),
    ('Morren Fitness Center', 'Morren Track'),
    ('Peet''s Coffee', 'Peet''s Seating')
  ) as e(building, space)
  where not exists (
    select 1 from spaces s join locations l on l.id = s."locationId"
    where lower(l.name) = lower(e.building) and lower(s.name) = lower(e.space)
  );
  if missing is not null then
    raise exception 'These default spaces could not be added: %', missing;
  end if;
end $$;

-- If the ids are automatic after all, move their counters past the new rows.
select setval(pg_get_serial_sequence('public.locations', 'id'), (select max(id) from locations))
where pg_get_serial_sequence('public.locations', 'id') is not null;
select setval(pg_get_serial_sequence('public.floors', 'id'), (select max(id) from floors))
where pg_get_serial_sequence('public.floors', 'id') is not null;
select setval(pg_get_serial_sequence('public.spaces', 'id'), (select max(id) from spaces))
where pg_get_serial_sequence('public.spaces', 'id') is not null;
select setval(pg_get_serial_sequence('public.categories', 'id'), (select max(id) from categories))
where pg_get_serial_sequence('public.categories', 'id') is not null;

commit;

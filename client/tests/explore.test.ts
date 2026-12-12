// Tests searching, filtering, sorting and grouping spaces for Explore (src/utils/explore.ts).

import { floorNumber, orderSpaces } from '@/utils/buildings';
import { buildExploreGroups, NO_EXPLORE_FILTERS, shortSpaceName, spaceCountLabel } from '@/utils/explore';
import type { Location, Rating, Space } from '@/types';

const hekman = { id: 2, name: 'Hekman Library', hours: { openingTime: '07:00', closingTime: '23:00' } } as Location;
const johnnys = { id: 5, name: "Johnny's", hours: { openingTime: '09:00', closingTime: '17:00' } } as Location;

function space(id: number, locationId: number, name: string, extra: Partial<Space> = {}): Space {
  return {
    id,
    locationId,
    name,
    categoryId: 1,
    crowdRating: 50,
    currentNoiseLevel: 'social',
    ...extra,
  } as Space;
}

const quietFloor = space(1, 2, '4th Floor Quiet Study', { crowdRating: 20, currentNoiseLevel: 'whisper' });
const mainFloor = space(2, 2, 'Main Floor Tables', { crowdRating: 60 });
const peets = space(3, 5, "Peet's Seating", { crowdRating: 85, categoryId: 2, currentNoiseLevel: 'loud' });
const orphan = space(4, 99, 'Mystery Nook', { crowdRating: 10 });

const rate = (id: number, spaceId: number, numStars: number) => ({ id, spaceId, numStars }) as Rating;
const ratings = [rate(1, 1, 5), rate(2, 1, 4), rate(3, 2, 3), rate(4, 3, 4), rate(5, 3, 5), rate(6, 3, 5)];

const spaces = [quietFloor, mainFloor, peets, orphan];
const locations = [hekman, johnnys];
const noon = new Date(2026, 11, 7, 12, 0);

const names = (groups: ReturnType<typeof buildExploreGroups>) =>
  groups.map((group) => [group.location?.name ?? null, group.rows.map((row) => row.space.name)]);

describe('buildExploreGroups', () => {
  test('groups spaces by building, least busy first, unknown building last', () => {
    expect(names(buildExploreGroups(spaces, locations, ratings, NO_EXPLORE_FILTERS, 'least-busy', noon))).toEqual([
      ['Hekman Library', ['4th Floor Quiet Study', 'Main Floor Tables']],
      ["Johnny's", ["Peet's Seating"]],
      [null, ['Mystery Nook']],
    ]);
  });

  test('adds each space its star average and review count', () => {
    const [hekmanGroup] = buildExploreGroups(spaces, locations, ratings, NO_EXPLORE_FILTERS, 'least-busy', noon);

    expect(hekmanGroup.rows[0].summary).toEqual({ average: 4.5, count: 2 });
  });

  test('orders buildings by their best row for the chosen sort', () => {
    const groups = buildExploreGroups(spaces, locations, ratings, NO_EXPLORE_FILTERS, 'most-reviewed', noon);

    expect(names(groups)[0]).toEqual(["Johnny's", ["Peet's Seating"]]);
  });

  test('sorts best rated by average, then by review count', () => {
    const groups = buildExploreGroups(spaces, locations, ratings, NO_EXPLORE_FILTERS, 'best-rated', noon);

    expect(groups[0].location?.name).toBe("Johnny's");
    expect(groups[1].rows.map((row) => row.space.name)).toEqual(['4th Floor Quiet Study', 'Main Floor Tables']);
  });

  test('ignores apostrophes, so "peets" finds Peet\'s', () => {
    const groups = buildExploreGroups(
      spaces,
      locations,
      ratings,
      { ...NO_EXPLORE_FILTERS, query: 'peets' },
      'least-busy',
      noon,
    );
    expect(groups.flatMap((group) => group.rows.map((row) => row.space.name))).toEqual(["Peet's Seating"]);
  });

  test('searches space and building names, ignoring case', () => {
    const byBuilding = buildExploreGroups(
      spaces,
      locations,
      ratings,
      { ...NO_EXPLORE_FILTERS, query: 'hekman' },
      'least-busy',
      noon,
    );
    const bySpace = buildExploreGroups(
      spaces,
      locations,
      ratings,
      { ...NO_EXPLORE_FILTERS, query: ' PEET ' },
      'least-busy',
      noon,
    );

    expect(spaceCountLabel(byBuilding)).toBe('2 spaces');
    expect(names(bySpace)).toEqual([["Johnny's", ["Peet's Seating"]]]);
  });

  test('filters by category, quiet and open now', () => {
    const social = buildExploreGroups(
      spaces,
      locations,
      ratings,
      { ...NO_EXPLORE_FILTERS, categoryId: 2 },
      'least-busy',
      noon,
    );
    const quiet = buildExploreGroups(
      spaces,
      locations,
      ratings,
      { ...NO_EXPLORE_FILTERS, quiet: true },
      'least-busy',
      noon,
    );
    const lateNight = new Date(2026, 11, 7, 20, 0);
    const open = buildExploreGroups(
      spaces,
      locations,
      ratings,
      { ...NO_EXPLORE_FILTERS, openNow: true },
      'least-busy',
      lateNight,
    );

    expect(names(social)).toEqual([["Johnny's", ["Peet's Seating"]]]);
    expect(names(quiet)).toEqual([['Hekman Library', ['4th Floor Quiet Study']]]);
    // Johnny's has closed; the space with an unknown building is kept.
    expect(names(open).map(([building]) => building)).toEqual(['Hekman Library', null]);
  });

  test('returns no groups when nothing matches', () => {
    const groups = buildExploreGroups(
      spaces,
      locations,
      ratings,
      { ...NO_EXPLORE_FILTERS, query: 'gym' },
      'least-busy',
      noon,
    );

    expect(groups).toEqual([]);
    expect(spaceCountLabel(groups)).toBe('0 spaces');
  });
});

describe('spaceCountLabel', () => {
  test('uses the singular for one space', () => {
    expect(
      spaceCountLabel([{ location: hekman, rows: [{ space: quietFloor, summary: { average: 0, count: 0 } }] }]),
    ).toBe('1 space');
  });
});

describe('shortSpaceName', () => {
  test("removes the building's full name", () => {
    expect(shortSpaceName('Hekman Library Basement', 'Hekman Library')).toBe('Basement');
    expect(shortSpaceName('Hekman Library 3rd Floor', 'Hekman Library')).toBe('3rd Floor');
  });

  test("removes the building's initials", () => {
    expect(shortSpaceName('CFAC Practice Rooms', 'Covenant Fine Arts Center')).toBe('Practice Rooms');
  });

  test("removes the building's first word", () => {
    expect(shortSpaceName('Hekman Commons Seating', 'Hekman Library')).toBe('Commons Seating');
  });

  test('keeps names that do not start with the building, or would be left empty', () => {
    expect(shortSpaceName("Peet's Seating", "Johnny's")).toBe("Peet's Seating");
    expect(shortSpaceName('Hekman Library', 'Hekman Library')).toBe('Hekman Library');
    expect(shortSpaceName('Mystery Nook', undefined)).toBe('Mystery Nook');
  });

  test('ignores case and a dash after the building name', () => {
    expect(shortSpaceName('hekman library - quiet study', 'Hekman Library')).toBe('Quiet study');
  });
});

describe('orderSpaces', () => {
  const space = (id: number, name: string) => ({ ...quietFloor, id, name });
  const hekman = [
    space(14, 'Hekman Library 5th Floor'),
    space(12, 'Hekman Library 3rd Floor'),
    space(11, 'Hekman Library Student Commons 2nd Floor'),
    space(20, 'Hekman Library Atrium'),
    space(10, 'Hekman Library Basement 1st Floor'),
    space(13, 'Hekman Library 4th Floor'),
  ];

  it('goes from the 1st floor to the 5th, then A to Z', () => {
    expect(orderSpaces(hekman, () => false).map((item) => item.id)).toEqual([10, 11, 12, 13, 14, 20]);
  });

  it('puts pinned spaces first, still in floor order', () => {
    const pinned = new Set([14, 12]);
    expect(orderSpaces(hekman, (id) => pinned.has(id)).map((item) => item.id)).toEqual([12, 14, 10, 11, 13, 20]);
  });

  it('reads the floor number from the name', () => {
    expect(floorNumber('Hekman Library Basement 1st Floor')).toBe(1);
    expect(floorNumber('Hekman Library Student Commons 2nd Floor')).toBe(2);
    expect(floorNumber("Peet's Seating")).toBeNull();
  });
});

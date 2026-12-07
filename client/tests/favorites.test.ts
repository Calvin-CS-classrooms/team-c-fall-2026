// Tests grouping pinned spaces by building for Profile (src/utils/favorites.ts).

import { groupFavoritesByBuilding } from '@/utils/favorites';
import type { Favorites, Location, Space } from '@/types';

const hekman = { id: 2, name: 'Hekman Library' } as Location;
const north = { id: 3, name: 'North Hall' } as Location;
const basement = { id: 10, locationId: 2, name: 'Hekman Library Basement' } as Space;
const fifth = { id: 14, locationId: 2, name: 'Hekman Library 5th Floor' } as Space;
const cube = { id: 9, locationId: 3, name: 'CUBE' } as Space;
const orphan = { id: 50, locationId: 99, name: 'Mystery Nook' } as Space;

const pin = (spaceId: number): Favorites => ({ userId: 1, spaceId, createdAt: '2026-12-05T12:00:00Z' });
const spaces = [basement, fifth, cube, orphan];
const locations = [hekman, north];

describe('groupFavoritesByBuilding', () => {

  test('puts each pinned space under its building, buildings by name', () => {
    expect(groupFavoritesByBuilding([pin(9), pin(14), pin(10)], spaces, locations)).toEqual([
      { location: hekman, spaces: [fifth, basement] },
      { location: north, spaces: [cube] },
    ]);
  });

  test('puts spaces with an unknown building last', () => {
    const groups = groupFavoritesByBuilding([pin(50), pin(9)], spaces, locations);

    expect(groups.map((group) => group.location?.name ?? null)).toEqual(['North Hall', null]);
    expect(groups[1].spaces).toEqual([orphan]);
  });

  test('leaves out favorites for spaces the app does not know, and duplicates', () => {
    expect(groupFavoritesByBuilding([pin(999), pin(9), pin(9)], spaces, locations)).toEqual([
      { location: north, spaces: [cube] },
    ]);
  });

  test('returns nothing when there are no favorites', () => {
    expect(groupFavoritesByBuilding([], spaces, locations)).toEqual([]);
  });

});

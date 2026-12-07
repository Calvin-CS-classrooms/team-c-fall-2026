// Groups a student's pinned spaces by building for the Profile screen.

import type { Favorites, Location, Space } from '@/types';

export interface FavoriteBuilding {
  /** The building, or null for pinned spaces whose building isn't known. */
  location: Location | null;
  /** The pinned spaces in it, in the order they were pinned. */
  spaces: Space[];
}

/**
 * Groups favorites by the building their space is in, buildings sorted by
 * name (unknown buildings last). Favorites for spaces the app doesn't know
 * are left out.
 */
export function groupFavoritesByBuilding(
  favorites: Favorites[],
  spaces: Space[],
  locations: Location[],
): FavoriteBuilding[] {
  const spaceById = new Map(spaces.map((space) => [space.id, space]));
  const locationById = new Map(locations.map((location) => [location.id, location]));
  const groups = new Map<number, FavoriteBuilding>();

  for (const favorite of favorites) {
    const space = spaceById.get(favorite.spaceId);
    if (!space) continue;
    const group = groups.get(space.locationId) ?? {
      location: locationById.get(space.locationId) ?? null,
      spaces: [],
    };
    if (!group.spaces.some((pinned) => pinned.id === space.id)) group.spaces.push(space);
    groups.set(space.locationId, group);
  }

  return [...groups.values()].sort((a, b) => {
    if (!a.location) return 1;
    if (!b.location) return -1;
    return a.location.name.localeCompare(b.location.name);
  });
}

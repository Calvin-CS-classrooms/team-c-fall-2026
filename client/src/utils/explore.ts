// Search, filter, sort and group spaces for the Explore tab.

import type { Location, Rating, Space } from '@/types';
import { isQuietSpot } from '@/utils/discovery';
import { isLocationOpen } from '@/utils/hours';
import { summarizeRatings, type RatingSummary } from '@/utils/space-reviews';

export type ExploreSort = 'least-busy' | 'best-rated' | 'most-reviewed';

export const EXPLORE_SORTS: { key: ExploreSort; label: string }[] = [
  { key: 'least-busy', label: 'Least busy' },
  { key: 'best-rated', label: 'Best rated' },
  { key: 'most-reviewed', label: 'Most reviewed' },
];

export interface ExploreFilters {
  /** Text typed in the search bar; matches space or building names. */
  query: string;
  /** Only spaces in this category, or every category when null. */
  categoryId: number | null;
  quiet: boolean;
  openNow: boolean;
}

export const NO_EXPLORE_FILTERS: ExploreFilters = { query: '', categoryId: null, quiet: false, openNow: false };

export interface ExploreRow {
  space: Space;
  /** Star average and review count from the space's ratings. */
  summary: RatingSummary;
}

export interface ExploreGroup {
  /** The building, or null for spaces whose building is unknown. */
  location: Location | null;
  rows: ExploreRow[];
}

function compareRows(sort: ExploreSort) {
  return (a: ExploreRow, b: ExploreRow): number => {
    if (sort === 'least-busy') {
      return a.space.crowdRating - b.space.crowdRating || b.summary.average - a.summary.average;
    }
    if (sort === 'best-rated') {
      return b.summary.average - a.summary.average || b.summary.count - a.summary.count;
    }
    return b.summary.count - a.summary.count || b.summary.average - a.summary.average;
  };
}

/**
 * The spaces that match the filters, grouped by building and sorted.
 *
 * Rows inside a building follow the chosen sort, and buildings are ordered by
 * their first (best) row, so the top of the list is always the best match.
 * Spaces whose building is unknown come last. Buildings without usable hours
 * count as open, so "Open now" never hides places we cannot judge.
 */
export function buildExploreGroups(
  spaces: Space[],
  locations: Location[],
  ratings: Rating[],
  filters: ExploreFilters,
  sort: ExploreSort,
  now: Date = new Date(),
): ExploreGroup[] {
  const byId = new Map(locations.map((location) => [location.id, location]));
  const query = searchText(filters.query);
  const compare = compareRows(sort);

  const rows = spaces
    .filter((space) => {
      const location = byId.get(space.locationId);
      if (filters.categoryId !== null && space.categoryId !== filters.categoryId) return false;
      if (filters.quiet && !isQuietSpot(space)) return false;
      if (filters.openNow && location && !(isLocationOpen(location, now) ?? true)) return false;
      if (query) {
        const names = searchText(`${space.name} ${location?.name ?? ''}`);
        if (!names.includes(query)) return false;
      }
      return true;
    })
    .map((space) => ({
      space,
      summary: summarizeRatings(ratings.filter((rating) => rating.spaceId === space.id)),
    }))
    .sort(compare);

  // Rows are already sorted, so each building's rows and the building order
  // (by first appearance) follow the sort.
  const groups = new Map<number | null, ExploreGroup>();
  for (const row of rows) {
    const location = byId.get(row.space.locationId) ?? null;
    const key = location?.id ?? null;
    if (!groups.has(key)) groups.set(key, { location, rows: [] });
    groups.get(key)!.rows.push(row);
  }

  const known = [...groups.values()].filter((group) => group.location);
  const unknown = groups.get(null);
  return unknown ? [...known, unknown] : known;
}

/** "14 spaces" or "1 space". */
export function spaceCountLabel(groups: ExploreGroup[]): string {
  const count = groups.reduce((sum, group) => sum + group.rows.length, 0);
  return `${count} ${count === 1 ? 'space' : 'spaces'}`;
}

/** "Covenant Fine Arts Center" → "CFAC". */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase())
    .join('');
}

/**
 * A space's name without its building's name in front, for lists that already
 * show the building above the space.
 *
 * Removes the building's full name ("Hekman Library Basement" → "Basement"),
 * its initials ("CFAC Practice Rooms" under Covenant Fine Arts Center →
 * "Practice Rooms") or its first word ("Hekman Commons" → "Commons").
 * Keeps the full name when nothing would be left.
 */
export function shortSpaceName(spaceName: string, buildingName: string | undefined): string {
  // A space named just like its building keeps its name.
  if (!buildingName || spaceName.trim().toLowerCase() === buildingName.trim().toLowerCase()) return spaceName;
  const prefixes = [buildingName, initials(buildingName), buildingName.split(/\s+/)[0]].filter(
    (prefix) => prefix.length > 1,
  );
  for (const prefix of prefixes) {
    if (spaceName.toLowerCase().startsWith(`${prefix.toLowerCase()} `)) {
      const rest = spaceName.slice(prefix.length).replace(/^[\s\-–—:·]+/, '');
      if (rest) return rest.charAt(0).toUpperCase() + rest.slice(1);
    }
  }
  return spaceName;
}

/** Lowercase, without apostrophes, so "johnnys" finds "Johnny's Cave". */
function searchText(text: string): string {
  return text.trim().toLowerCase().replace(/['’]/g, '');
}

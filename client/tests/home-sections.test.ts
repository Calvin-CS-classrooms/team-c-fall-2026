// Tests the helpers behind Home's Spot Finder card and suggestions section.
import { locations } from '@/data/locations';
import { spaces } from '@/data/spaces';
import { groupByBuilding } from '@/components/spot-finder-card';
import { newestSuggestions } from '@/components/suggestion-preview-list';
import { answerSpotQuery } from '@/services/spot-agent';
import type { SpotSuggestion } from '@/types';

describe('Spot Finder grouping', () => {
  it('names each building once and lists its spots under it', () => {
    const response = answerSpotQuery('whiteboards in hekman', spaces, { locations });
    const groups = groupByBuilding(response.recommendations, locations, spaces);

    expect(groups).toHaveLength(1);
    expect(groups[0].name).toBe('Hekman Library');
    expect(groups[0].picks.length).toBe(response.recommendations.length);
  });

  it('keeps the order the buildings were ranked in', () => {
    const response = answerSpotQuery('best place to socialize', spaces, { locations });
    const groups = groupByBuilding(response.recommendations, locations, spaces);
    const firstIds = [...new Set(response.recommendations.map(({ space }) => space.locationId))];
    expect(groups.map((group) => group.locationId)).toEqual(firstIds);
  });

  it("averages the building's rated spaces", () => {
    const response = answerSpotQuery('whiteboards in hekman', spaces, { locations });
    const [group] = groupByBuilding(response.recommendations, locations, spaces);
    const hekman = spaces.filter((space) => space.locationId === 1);
    const average = hekman.reduce((sum, space) => sum + space.overallRating, 0) / hekman.length;
    expect(group.rating).toBeCloseTo(average);
  });
});

describe('newest suggestions on Home', () => {
  const suggestion = (id: number, createdAt: string, status: SpotSuggestion['status'] = 'processed') =>
    ({
      id,
      userId: 1,
      locationId: 1,
      name: `S${id}`,
      description: '',
      type: 'addition',
      createdAt,
      numUpvotes: 0,
      status,
    }) as SpotSuggestion;

  it('shows the three newest, newest first, without rejected ones', () => {
    const list = [
      suggestion(1, '2026-12-01T10:00:00Z'),
      suggestion(2, '2026-12-05T10:00:00Z'),
      suggestion(3, '2026-12-07T10:00:00Z', 'rejected'),
      suggestion(4, '2026-12-03T10:00:00Z', 'approved'),
      suggestion(5, '2026-12-06T10:00:00Z'),
    ];
    expect(newestSuggestions(list).map((item) => item.id)).toEqual([5, 2, 4]);
  });
});

// Tests the "What's here" tags on each space.
import { amenities } from '@/data/amenities';
import { getAmenityNamesForSpace, spacesWithAmenities } from '@/data/space-amenities';
import { spaces } from '@/data/spaces';

// Spaces that exist only in the Supabase spaces table, not in the bundled data.
const SERVER_ONLY_SPACES = [
  'North Hall 2nd Floor Offices',
  'CUBE',
  "Common's Annex 1st Floor",
  "Common's Annex 2nd Floor",
  'Science Building 1st Floor',
  'Science Building 2nd Floor',
  'Science Building 3rd Floor',
  'CFAC Practice Rooms',
  'Hiemenga Printer Study Area',
];

const GYM_TAGS = ['Free Weights', 'Cardio Machines', 'Strength Machines', 'Locker Rooms', 'Running Track'];

describe('space tags', () => {
  it('lists tags for every bundled and server space', () => {
    for (const name of [...spaces.map((space) => space.name), ...SERVER_ONLY_SPACES]) {
      expect([name, getAmenityNamesForSpace(name).length > 0]).toEqual([name, true]);
    }
  });

  it('uses only tag names from the amenities list, each once per space', () => {
    const known = new Set(amenities.map((amenity) => amenity.name));
    for (const name of spacesWithAmenities) {
      const tags = getAmenityNamesForSpace(name);
      expect(new Set(tags).size).toBe(tags.length);
      for (const tag of tags) expect([name, tag, known.has(tag)]).toEqual([name, tag, true]);
    }
  });

  it('returns no tags for an unknown space', () => {
    expect(getAmenityNamesForSpace('Nowhere')).toEqual([]);
  });

  it('keeps gym tags to Morren Fitness Center', () => {
    for (const name of spacesWithAmenities.filter((space) => !space.startsWith('Morren'))) {
      expect([name, getAmenityNamesForSpace(name).filter((tag) => GYM_TAGS.includes(tag))]).toEqual([name, []]);
    }
  });

  it('tags the Business Building for study, not exercise', () => {
    expect(getAmenityNamesForSpace('Business Commons')).toEqual([
      'Seating',
      'Individual Seating',
      'Window Seating',
      'Natural Light',
    ]);
    expect(getAmenityNamesForSpace('Business Quiet Rooms')).toEqual(['Quiet', 'Study Rooms', 'Group Friendly']);
  });

  it('separates the weight room from the cardio floor', () => {
    expect(getAmenityNamesForSpace('Morren Main Gym')).not.toContain('Free Weights');
    expect(getAmenityNamesForSpace('Morren Weight Room')).not.toContain('Cardio Machines');
  });
});

describe('campus-wide amenities', () => {
  // Every building has Wi-Fi and outlets, so listing them on each space adds noise.
  it('does not list Wi-Fi or outlets as amenities', () => {
    const names = amenities.map((amenity) => amenity.name);

    expect(names).not.toContain('Wi-Fi');
    expect(names).not.toContain('Outlets');
  });
});

describe('Hekman Library amenities', () => {
  it.each([
    [
      'Basement',
      'Hekman Library Basement 1st Floor',
      ['Individual Desks with Monitors', 'Gaming PCs', 'Gaming Room', 'CIT Department', 'Printer', 'Group Tables'],
    ],
    [
      'Student Commons',
      'Hekman Library Student Commons 2nd Floor',
      [
        'Group Friendly',
        'Vending Machines',
        "Peet's Coffee",
        'CIT Help Desk',
        'Printer',
        'Group Tables',
        'Whiteboards',
        'Student Success',
        'Intercultural Student Office (CISD)',
        'Service-Learning Office',
        'Sexuality Series Office',
        'Tutoring Room',
        'Student Engagement Office',
        'Commons Square',
        'Honors Office',
      ],
    ],
    [
      '3rd Floor',
      'Hekman Library 3rd Floor',
      [
        'Reservable Individual Study Rooms',
        'Fireplace',
        'Open Social Area',
        'Rhetoric Center',
        'Library Help Desk',
        'Printer',
        'Group Friendly',
        'Career Center',
        'Campus Ministries',
        'Group Tables',
      ],
    ],
    [
      '4th Floor',
      'Hekman Library 4th Floor',
      ['PhD Seminary Office', 'H. Henry Meeter Center', 'Seminary Carrels', 'Group Tables', 'Study Carrels', 'Whiteboards'],
    ],
    ['5th Floor', 'Hekman Library 5th Floor', ['Group Tables', 'Study Carrels', 'Whiteboards']],
  ])('lists what the %s has', (_level, spaceName, expected) => {
    expect(getAmenityNamesForSpace(spaceName)).toEqual(expected);
  });
});

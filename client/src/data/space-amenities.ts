// What each space offers, shown as "What's here" tags on the building page.
//
// Keyed by space name, not id: the app swaps the bundled spaces for the
// server's at startup, and the server's ids are different, so an id-keyed list
// would show one space's tags on another (e.g. gym tags on the Business
// Building). Names match both the bundled spaces and the Supabase spaces table.
// Every name used here is listed in amenities.ts. Wi-Fi and outlets are
// campus-wide, so no space lists them.

const AMENITIES_BY_SPACE: Record<string, string[]> = {
  // Hekman Library, bottom to top
  'Hekman Library Basement 1st Floor': [
    'Individual Desks with Monitors',
    'Gaming PCs',
    'Gaming Room',
    'CIT Department',
    'Printer',
    'Group Tables',
  ],
  'Hekman Library Student Commons 2nd Floor': [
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
  'Hekman Library 3rd Floor': [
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
  'Hekman Library 4th Floor': [
    'PhD Seminary Office',
    'H. Henry Meeter Center',
    'Seminary Carrels',
    'Group Tables',
    'Study Carrels',
    'Whiteboards',
  ],
  'Hekman Library 5th Floor': ['Group Tables', 'Study Carrels', 'Whiteboards'],

  // Commons Dining Hall
  "Johnny's Cave 1st Floor": ['Food Nearby', 'Lounge Seating', 'Group Friendly'],
  'Commons Dining 2nd Floor': ['Dining Hall', 'Seating', 'Group Tables', 'Vegetarian'],
  'Commons Upper Crust 3rd Floor': ['Dining Hall', 'Seating', 'Group Tables'],

  // Common's Annex (only in the Supabase spaces table)
  "Common's Annex 1st Floor": ['Seating', 'Group Friendly'],
  "Common's Annex 2nd Floor": ['Seating', 'Group Friendly'],

  // Science Building (only in the Supabase spaces table)
  'Science Building 1st Floor': ['Seating', 'Group Tables', 'Whiteboards'],
  'Science Building 2nd Floor': ['Seating', 'Group Tables', 'Whiteboards'],
  'Science Building 3rd Floor': ['Seating', 'Group Tables', 'Whiteboards'],

  // Business Building
  'Business Commons': ['Seating', 'Individual Seating', 'Window Seating', 'Natural Light'],
  'Business Quiet Rooms': ['Quiet', 'Study Rooms', 'Group Friendly'],

  // North Hall
  'North Classroom Wing': ['Quiet', 'Seating'],
  'North Window Study': ['Individual Seating', 'Window Seating', 'Natural Light'],
  'North Hall 2nd Floor Offices': ['Faculty Offices', 'Quiet'],
  CUBE: ['Seating', 'Group Tables', 'Group Friendly'],

  // Spoelhof Fieldhouse Complex
  'Spoelhof Main Atrium': ['Seating', 'Natural Light', 'Group Friendly'],
  'Spoelhof Upper Walkway': ['Seating', 'Individual Seating'],

  // DeVries Greenhouse Lounge
  'Greenhouse Lounge': ['Lounge Seating', 'Plants', 'Quiet'],
  'Greenhouse Atrium Walkway': ['Seating', 'Natural Light', 'Plants'],

  // Covenant Fine Arts Center
  'CFAC Practice Lounges': ['Practice Nooks', 'Study Carrels'],
  'CFAC Piano Alcove': ['Pianos', 'Acoustic Spaces'],
  'CFAC Practice Rooms': ['Practice Rooms', 'Pianos', 'Acoustic Spaces'],

  // Hiemenga Hall
  'Hiemenga Printer Study Area': ['Printer', 'Group Tables', 'Seating'],

  // Morren Fitness Center
  'Morren Main Gym': ['Cardio Machines', 'Locker Rooms'],
  'Morren Weight Room': ['Free Weights', 'Strength Machines', 'Locker Rooms'],
  'Morren Track': ['Running Track'],

  // Peet's Coffee
  "Peet's Seating": ['Espresso Bar', 'Lounge Seating', 'Mobile Order'],
};

/** The spaces that have tags, by name. */
export const spacesWithAmenities = Object.keys(AMENITIES_BY_SPACE);

/** Names of what a space offers (e.g. ['Fireplace', 'Whiteboards']); empty if none are listed. */
export function getAmenityNamesForSpace(spaceName: string): string[] {
  return AMENITIES_BY_SPACE[spaceName] ?? [];
}

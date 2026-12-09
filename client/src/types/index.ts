// ===== Main table interfaces (camelCase mapping of the DB schema) =====

import type { ImageProps } from 'expo-image';

export type NoiseLevel = 'whisper' | 'lowBuzz' | 'social' | 'loud';
export type DensityLevel = 'quiet' | 'moderate' | 'busy';
export type AmenityVote = 'keep' | 'remove';


export interface User {
  id: number;
  firstName: string;
  lastName: string | null;
  email: string;
  createdAt: string; // TIMESTAMPTZ
  isVerified: boolean;
  isAnonymous: boolean;
  hasLocationAccess: boolean;
  numRatings: number;
  allowsNotifications: boolean;
  /** When the user requested account deletion, or null when none is pending. */
  deletionScheduledFor: string | null; // TIMESTAMPTZ
}

export interface LocationHours {
  openingTime: string;
  closingTime: string;
}

/**
 * One period a building is open: dayOfWeek is 0 (Sunday) to 6 (Saturday), and
 * times are "HH:MM". A closesAt at or before opensAt runs past midnight.
 */
export interface OpeningPeriod {
  dayOfWeek: number;
  opensAt: string;
  closesAt: string;
}

export interface Location {
  id: number;
  name: string;
  image: ImageProps['source']; // bundled asset or URL
  description: string;
  numFloors: number;
  numSpaces: number;
  hours: LocationHours; // later sourced from Google hours
  /**
   * When students can get in with their ID card, from Calvin's posted hours.
   * A day with no periods is closed; missing or empty means hours unknown.
   */
  weeklyHours?: OpeningPeriod[];
  /** Building centre, used to detect which building the student is in. Missing if unknown. */
  latitude?: number;
  longitude?: number;
}

export interface Space {
  id: number;
  locationId: number;
  categoryId: number;
  floorId: number;
  name: string;
  /** Optional image; when absent, cards fall back to showing the space name. */
  image?: ImageProps['source'];
  description: string;
  /** General/expected noise level of the area (DB column). */
  noiseLevel: NoiseLevel;
  spotSuggestionId: number | null;
  // Derived from ratings of this space:
  overallRating: number;
  crowdRating: number;
  /** Current noise level, derived from ratings of this space. */
  currentNoiseLevel: NoiseLevel;
}

/** A like (1), a dislike (-1), or no vote (0). */
export type Vote = 1 | -1 | 0;

/** A comment on a rating, as the server shapes it for the signed-in student. */
export interface RatingComment {
  id: number;
  ratingId: number;
  /** Null for someone else's anonymous comment, or a deleted account. */
  userId: number | null;
  body: string;
  isAnonymous: boolean;
  createdAt: string;
  editedAt: string | null;
  numUpvotes: number;
  numDownvotes: number;
  /** "Noah D."; null when anonymous. */
  authorName: string | null;
  isMine: boolean;
  myVote: Vote;
}

export interface Rating {
  id: number;
  userId: number;
  spaceId: number;
  createdAt: string;
  numStars: number;
  crowdRating: number;
  perceivedNoise: NoiseLevel;
  description: string;
  /** Likes. */
  numUpvotes: number;
  /** Dislikes; missing on older data means none. */
  numDownvotes?: number;
  /** How many comments it has; missing on older data means none. */
  numComments?: number;
  /**
   * How the signed-in student voted on this rating: 1 liked, -1 disliked, 0 or
   * missing not voted. Set by the app from GET /ratings/votes/mine.
   */
  myVote?: Vote;
  /**
   * Whether the rating was submitted with Anonymous Mode on. The owner is
   * still stored in userId, but the author is shown as "Anonymous user".
   * Missing (e.g. ratings from the server) means not anonymous.
   */
  isAnonymous?: boolean;
  /** The author as "Noah D.", sent by the server; null for anonymous ratings. */
  authorName?: string | null;
  /** Optional headline, shown in the live activity feed. */
  title?: string | null;
  /** The time the rating describes (earlier today, or now). Missing means the same as createdAt. */
  visitedAt?: string | null;
  /** When the author last edited it; missing or null if never edited. */
  editedAt?: string | null;
}

export interface Amenity {
  id: number;
  name: string;
}

export interface Category {
  id: number;
  name: string;
}

/** Composite-key join table: amenities available at a space. */
export interface SpaceAmenity {
  spaceId: number;
  amenityId: number;
}

export interface SpotSuggestion {
  id: number;
  userId: number;
  locationId: number;
  name: string;
  description: string;
  type: 'addition' | 'removal';
  createdAt: string;
  numUpvotes: number;
  status: 'processed' | 'beingTested' | 'approved' | 'rejected';
}

export interface Notification {
  id: number;
  userId: number;
  spaceId: number;
  createdAt: string;
  message: string;
  type: 'openSpot' | 'suggestionApproved' | 'systemNotification';
  isRead: boolean;
}

export interface Floor {
  id: number;
  locationId: number;
  name: string | null;
  noiseLevel: NoiseLevel;
}

/** Composite-key join table: a user's favorite spaces. */
export interface Favorites {
  userId: number;
  spaceId: number;
  createdAt: string;
}

/** Composite-key join table: a user's vote on a space suggestion. */
export interface SuggestionVote {
  suggestionId: number;
  userId: number;
  vote: 1 | -1;
  createdAt: string;
}

// ===== Kept legacy types (not DB tables) =====

export interface ActivityFeedItem {
  id: string;
  /** The rating this row shows, so tapping it can open the rating. */
  ratingId?: number;
  locationId: string;
  locationName: string;
  /** The rating's own headline, when the student wrote one. */
  title?: string;
  /** Whether the author edited the rating after posting it. */
  edited?: boolean;
  message: string;
  noise: NoiseLevel;
  waitMinutes?: number;
  minutesAgo: number;
}

export interface UserRating {
  id: string;
  locationId: string;
  locationName: string;
  stars: number;
  capacity: number;
  noise: NoiseLevel;
  amenities: string[];
  comment?: string;
  helpfulCount: number;
  createdMinutesAgo: number;
  /** Internal owner reference. Kept for anonymous ratings, cleared when the account is deleted. */
  ownerEmail: string | null;
  ownerName?: string;
  isAnonymous: boolean;
}

export interface SuggestedAmenity {
  name: string;
  votes: Record<string, AmenityVote>;
}

export interface NewSuggestionInput {
  /** The building the space is in. The suggestion form requires it. */
  locationId?: number;
  name: string;
  description: string;
  usage: string;
  amenities: string[];
}

export interface NewRatingInput {
  spaceId: number;
  numStars: number;
  crowdRating: number;
  perceivedNoise: NoiseLevel;
  description?: string;
  /** Post with the author hidden. Defaults to the Anonymous Mode setting when omitted. */
  isAnonymous?: boolean;
  /** Optional headline for the live feed. */
  title?: string;
  /** ISO time the rating describes, when it's earlier than now. Left out for "now". */
  visitedAt?: string;
}

/**
 * An edit to one of your ratings: only the fields that changed. The space
 * can't change. Null clears the title or tip, or resets the visit time to
 * when the rating was posted.
 */
export interface RatingChanges {
  numStars?: number;
  crowdRating?: number;
  perceivedNoise?: NoiseLevel;
  description?: string | null;
  isAnonymous?: boolean;
  title?: string | null;
  visitedAt?: string | null;
}

export interface AppSettings {
  geolocation: boolean;
  anonymousMode: boolean;
  capacityAlerts: boolean;
}


export interface FloorGuide {
  floor: string;
  description: string;
  noise: NoiseLevel;
}

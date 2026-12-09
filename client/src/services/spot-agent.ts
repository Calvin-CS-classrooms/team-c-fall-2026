// Spot Finder: answers "Ask Calvin" questions from live campus data (spaces,
// student ratings and building hours from Supabase). It reads the question for
// keywords on the phone; it doesn't call a language model, so a model could
// later replace it behind the same askSpotAgent signature.
//
// It understands noise, crowds, opening hours, the kind of place, "What's here"
// tags (whiteboards, printers, study rooms...), building names and "near X",
// and word forms like "socialize" or "studying".
// A follow-up like "something quieter" or "show me others" refines the last
// answer instead of starting over.
import { NoiseLabels } from '@/constants/colors';
import { getLocationById } from '@/data/locations';
import { getAmenityNamesForSpace } from '@/data/space-amenities';
import type { Location, Rating, Space } from '@/types';
import { formatMinutesAgo } from '@/utils/format';
import { distanceMeters } from '@/utils/geo';
import { openStatus } from '@/utils/hours';

/** How far (in metres) another building can be and still count as "near" one. */
export const NEAR_METERS = 200;
/** Ratings this recent describe how a space is right now. */
const RECENT_MINUTES = 60;

/** Everything the agent knows about one space when it answers. */
interface SpaceFacts {
  space: Space;
  location?: Location;
  amenities: string[];
  /** Whether the building is open now; undefined when its hours are unknown. */
  open?: boolean;
  hoursLabel?: string;
  ratingCount: number;
  recentCount: number;
  /** Average crowd (0-100) from ratings in the last hour, if there are any. */
  recentCrowd?: number;
  latestComment?: { text: string; minutesAgo: number };
}

interface Criterion {
  key: string;
  label: string;
  /** Criteria in the same group replace each other in a follow-up ("coffee instead"). */
  group?: 'kind' | 'place';
  test: (facts: SpaceFacts) => boolean;
  reason: (facts: SpaceFacts) => string;
}

interface KeywordCriterion extends Criterion {
  keywords: string[];
  /** Skip this criterion when the question matches, e.g. "not busy" for "busy". */
  unless?: RegExp;
}

/** What the agent was looking for, kept so a follow-up can refine it. */
export interface SpotConversation {
  criteria: { key: string; label: string }[];
  shownSpaceIds: number[];
}

export interface SpotRecommendation {
  space: Space;
  /** Requested things this space has. */
  reasons: string[];
  /** Requested things this space doesn't have. */
  missing: string[];
  /** Extra context: hours, recent activity, what students said. */
  details: string[];
}

export interface SpotAgentResponse {
  query: string;
  message: string;
  recommendations: SpotRecommendation[];
  exactMatch: boolean;
  /** True when this answer refined the previous one. */
  followUp: boolean;
  /** Pass back as `previous` so the next question can refine this answer. */
  conversation: SpotConversation;
}

export interface SpotAgentContext {
  /** Buildings, for hours, names and distances. Defaults to the app's list. */
  locations?: Location[];
  /** All ratings, for recent crowds and comments. */
  ratings?: Rating[];
  now?: Date;
  /** The last answer's conversation, to allow follow-ups. */
  previous?: SpotConversation | null;
}

const QUIET_LEVELS = new Set(['whisper', 'lowBuzz']);

/** A criterion met by having any of the given "What's here" tags. */
function tagCriterion(key: string, label: string, keywords: string[], tags: string[]): KeywordCriterion {
  const has = (facts: SpaceFacts) => facts.amenities.filter((name) => tags.includes(name));
  return {
    key,
    label,
    keywords,
    test: (facts) => has(facts).length > 0,
    reason: (facts) => `Has ${has(facts).join(', ')}`,
  };
}

const CRITERIA: KeywordCriterion[] = [
  {
    key: 'quiet',
    label: 'quiet',
    keywords: [
      'quiet',
      'silent',
      'focus',
      'concentrate',
      'calm',
      'peaceful',
      'exam',
      'midterm',
      'final',
      'no noise',
      'alone',
      'by myself',
      'solo',
      'lock in',
      'locked in',
      'grind',
      'deep work',
      'nap',
      'sleep',
    ],
    test: (f) => QUIET_LEVELS.has(f.space.currentNoiseLevel),
    reason: (f) => `${NoiseLabels[f.space.currentNoiseLevel]} noise level lately`,
  },
  {
    key: 'not-busy',
    label: 'not crowded',
    keywords: [
      'empty',
      'emptier',
      'not busy',
      'not too busy',
      'not too crowded',
      'not packed',
      'less busy',
      'not crowded',
      'less crowded',
      'uncrowded',
      'seat',
      'spread out',
      'free table',
      'available',
      'space to work',
    ],
    test: (f) => (f.recentCrowd ?? f.space.crowdRating) < 50,
    reason: (f) =>
      f.recentCrowd !== undefined
        ? `About ${f.recentCrowd}% full in the last hour`
        : `Usually about ${f.space.crowdRating}% full`,
  },
  {
    key: 'lively',
    label: 'lively right now',
    keywords: ['popular', 'busy', 'crowded', 'packed', 'lively', 'vibe', 'energy', 'happening'],
    unless: /\b(not|less|un|never)\s*(so\s+|too\s+|very\s+)?(busy|crowded|packed|popular)/,
    test: (f) => (f.recentCrowd ?? f.space.crowdRating) >= 50,
    reason: (f) =>
      f.recentCrowd !== undefined
        ? `About ${f.recentCrowd}% full in the last hour`
        : `Usually about ${f.space.crowdRating}% full`,
  },
  {
    key: 'open',
    label: 'open now',
    keywords: [
      'open',
      'right now',
      'tonight',
      'late',
      'late night',
      'midnight',
      'after hours',
      'this morning',
      'early',
    ],
    test: (f) => f.open === true,
    reason: (f) => f.hoursLabel ?? 'Open now',
  },
  {
    key: 'social',
    label: 'good for talking',
    keywords: [
      'social',
      'hang out',
      'hanging out',
      'hangout',
      'chat',
      'chatting',
      'talk',
      'meet up',
      'meet friends',
      'meet people',
      'mingle',
      'friend',
      'fun',
      'games',
      'catch up',
      'loud',
      'noisy',
    ],
    // Gyms are loud, but not for talking.
    test: (f) =>
      f.space.categoryId !== 3 &&
      (!QUIET_LEVELS.has(f.space.currentNoiseLevel) || f.amenities.includes('Open Social Area')),
    reason: (f) =>
      f.amenities.includes('Open Social Area')
        ? 'Has an open social area'
        : `${NoiseLabels[f.space.currentNoiseLevel]} noise level, fine for talking`,
  },
  {
    key: 'study',
    label: 'a study spot',
    group: 'kind',
    keywords: [
      'study',
      'studies',
      'studied',
      'homework',
      'read',
      'work on',
      'cram',
      'paper',
      'essay',
      'assignment',
      'learn',
      'review',
      'lab report',
      'productive',
    ],
    test: (f) => f.space.categoryId === 1,
    reason: () => 'Built for studying',
  },
  {
    key: 'food',
    label: 'food or coffee',
    group: 'kind',
    keywords: [
      'coffee',
      'cafe',
      'latte',
      'espresso',
      'tea',
      'drink',
      'caffeine',
      'food',
      'eat',
      'lunch',
      'dinner',
      'breakfast',
      'brunch',
      'snack',
      'bite',
      'hungry',
      'starving',
      'meal',
      'pizza',
    ],
    test: (f) => f.space.categoryId === 2,
    reason: () => 'Food or coffee on site',
  },
  {
    key: 'workout',
    label: 'a place to work out',
    group: 'kind',
    keywords: [
      'gym',
      'workout',
      'work out',
      'working out',
      'exercise',
      'basketball',
      'hoops',
      'volleyball',
      'pickleball',
      'sport',
      'fitness',
      'sweat',
    ],
    test: (f) => f.space.categoryId === 3,
    reason: () => 'Athletics and rec space',
  },
  {
    key: 'power',
    label: 'Wi-Fi and outlets',
    keywords: ['outlet', 'plug', 'charge', 'charging', 'wifi', 'wi-fi', 'internet'],
    // Wi-Fi and outlets are everywhere on campus, so every space has them.
    test: () => true,
    reason: () => 'Wi-Fi and outlets (campus-wide)',
  },
  tagCriterion('whiteboards', 'whiteboards', ['whiteboard'], ['Whiteboards']),
  tagCriterion(
    'group',
    'room for a group',
    ['group', 'team', 'project', 'together', 'collaborate', 'club', 'meeting', 'study buddies', 'classmates'],
    ['Group Friendly', 'Group Tables', 'Study Rooms'],
  ),
  tagCriterion('printer', 'a printer', ['printer', 'print', 'printing'], ['Printer']),
  tagCriterion(
    'light',
    'natural light',
    ['window', 'sunlight', 'natural light', 'sunny', 'bright'],
    ['Natural Light', 'Window Seating'],
  ),
  tagCriterion(
    'room',
    'a study room',
    ['study room', 'private room', 'reserve', 'reservable'],
    ['Study Rooms', 'Reservable Individual Study Rooms'],
  ),
  tagCriterion(
    'computers',
    'computers',
    ['computer', 'pc', 'monitor', 'gaming'],
    ['Gaming PCs', 'Individual Desks with Monitors'],
  ),
  tagCriterion(
    'desk',
    'a desk',
    ['desk', 'carrel'],
    ['Individual Desks', 'Individual Desks with Monitors', 'Study Carrels', 'Seminary Carrels'],
  ),
  tagCriterion(
    'comfy',
    'comfy seating',
    ['comfy', 'comfortable', 'couch', 'sofa', 'armchair', 'cozy', 'lounge', 'fireplace', 'relax', 'chill'],
    ['Lounge Seating', 'Fireplace'],
  ),
  tagCriterion(
    'music',
    'music practice',
    ['piano', 'practice room', 'music', 'instrument'],
    ['Pianos', 'Practice Rooms', 'Practice Nooks'],
  ),
  tagCriterion('vegetarian', 'vegetarian food', ['vegetarian', 'vegan'], ['Vegetarian']),
  tagCriterion('halal', 'halal food', ['halal'], ['Halal Options']),
  tagCriterion(
    'tutoring',
    'tutoring or writing help',
    ['tutor', 'tutoring', 'writing help', 'rhetoric'],
    ['Tutoring Room', 'Rhetoric Center'],
  ),
  tagCriterion(
    'weights',
    'weights',
    ['weights', 'lift', 'lifting', 'bench press'],
    ['Free Weights', 'Strength Machines'],
  ),
  tagCriterion('cardio', 'cardio machines', ['cardio', 'treadmill', 'elliptical'], ['Cardio Machines']),
  tagCriterion('track', 'a running track', ['track', 'run', 'running', 'jog', 'jogging'], ['Running Track']),
];

/**
 * Words too common in building names to identify one ("North Hall" -> "north").
 * Kind-of-place words are left out too, so "coffee" asks for food or coffee
 * anywhere, not only at Peet's Coffee.
 */
const STOP_WORDS = new Set([
  'the',
  'my',
  'me',
  'campus',
  'here',
  'building',
  'hall',
  'center',
  'complex',
  'lounge',
  'lounges',
  'coffee',
  'dining',
  'fitness',
  'practice',
]);

/**
 * Endings that still mean the same word, so "social" matches "socialize" and
 * "socializing", "quiet" matches "quieter" and "study" matches "studying".
 */
const WORD_ENDINGS = '(s|es|d|ed|er|ers|est|ing|ize|izing|ized|ise|ising)?';

/** Whether `query` contains `phrase` as whole words, in any of its word forms. */
function hasPhrase(query: string, phrase: string): boolean {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z])${escaped}${WORD_ENDINGS}($|[^a-z])`).test(query);
}

/** "best", "top rated"... the student wants the highest-rated spots. */
const BEST_WORDS = /\b(best|top|top rated|highest rated|favou?rite|recommend\w*|good|great|nicest|coolest)\b/;

/** Lower-case words that name a building, e.g. "Hekman Library" -> hekman, library, "hekman library". */
function buildingAliases(location: Location): string[] {
  const name = location.name.toLowerCase().replace(/[’']/g, "'");
  const words = name.split(/\s+/).filter((word) => word.length >= 4 && !STOP_WORDS.has(word));
  return [name, ...words];
}

function findBuilding(text: string, locations: Location[]): Location | undefined {
  return locations.find((location) => buildingAliases(location).some((alias) => hasPhrase(text, alias)));
}

function inBuildingCriterion(location: Location): Criterion {
  return {
    key: `in:${location.id}`,
    label: `in ${location.name}`,
    group: 'place',
    test: (f) => f.space.locationId === location.id,
    reason: () => `In ${location.name}`,
  };
}

function distanceTo(facts: SpaceFacts, target: Location): number | undefined {
  const from = facts.location;
  if (from?.latitude === undefined || from.longitude === undefined) return undefined;
  if (target.latitude === undefined || target.longitude === undefined) return undefined;
  return distanceMeters(
    { latitude: from.latitude, longitude: from.longitude },
    { latitude: target.latitude, longitude: target.longitude },
  );
}

function nearBuildingCriterion(location: Location): Criterion {
  return {
    key: `near:${location.id}`,
    label: `near ${location.name}`,
    group: 'place',
    test: (f) => {
      if (f.space.locationId === location.id) return true;
      const distance = distanceTo(f, location);
      return distance !== undefined && distance <= NEAR_METERS;
    },
    reason: (f) =>
      f.space.locationId === location.id
        ? `In ${location.name}`
        : `About ${Math.round((distanceTo(f, location) ?? 0) / 10) * 10} m from ${location.name}`,
  };
}

/** "near the greenhouse" when no building has that name: match the space description. */
function nearTextCriterion(phrase: string): Criterion | null {
  const target = phrase.split(/\s+/).find((word) => word.length >= 4 && !STOP_WORDS.has(word));
  if (!target) return null;
  return {
    key: `near-text:${phrase}`,
    label: `near ${phrase}`,
    group: 'place',
    test: (f) => f.space.description.toLowerCase().includes(target),
    reason: () => `At or next to the ${phrase}`,
  };
}

const NEAR_PATTERN = /(?:near|nearer to|close to|closer to|by|next to|around)\s+(?:the\s+)?([a-z'’]+(?:\s+[a-z'’]+)?)/;

/** The place the student asked about: "near X", or a building named anywhere. */
function placeCriterion(query: string, locations: Location[], facts: SpaceFacts[]): Criterion | null {
  const near = query.match(NEAR_PATTERN);
  if (near) {
    const building = findBuilding(near[1], locations);
    if (building) return nearBuildingCriterion(building);
    const byText = nearTextCriterion(near[1]);
    if (byText && facts.some(byText.test)) return byText;
  }
  const named = findBuilding(query, locations);
  return named ? inBuildingCriterion(named) : null;
}

/** Rebuilds a criterion saved in a conversation. */
function criterionFromKey(key: string, label: string, locations: Location[]): Criterion | null {
  const fixed = CRITERIA.find((criterion) => criterion.key === key);
  if (fixed) return fixed;
  const [kind, value] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  const location = locations.find((item) => String(item.id) === value);
  if (kind === 'in' && location) return inBuildingCriterion(location);
  if (kind === 'near' && location) return nearBuildingCriterion(location);
  if (kind === 'near-text') return nearTextCriterion(label.replace(/^near /, ''));
  return null;
}

const FOLLOW_UP_START = /^(and|also|but|with|plus|what about|how about|instead|only|make it|more|less|one|ok|okay)\b/;
const FOLLOW_UP_WORDS =
  /\b(quieter|emptier|closer|nearer|less busy|less crowded|other|others|another|else|instead|different)\b/;
const SHOW_OTHERS = /\b(other|others|another|else|different|more options|more spots)\b/;

function gatherFacts(spaces: Space[], locations: Location[], ratings: Rating[], now: Date): SpaceFacts[] {
  const locationFor = (id: number) => locations.find((location) => location.id === id) ?? getLocationById(id);
  return spaces.map((space) => {
    const location = locationFor(space.locationId);
    const status = location ? openStatus(location, now) : undefined;
    const own = ratings.filter((rating) => rating.spaceId === space.id);
    const minutesAgo = (rating: Rating) =>
      Math.max(0, Math.round((now.getTime() - new Date(rating.createdAt).getTime()) / 60000));
    const recent = own.filter((rating) => minutesAgo(rating) <= RECENT_MINUTES);
    const latest = [...own]
      .filter((rating) => rating.description?.trim())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    return {
      space,
      location,
      amenities: getAmenityNamesForSpace(space.name),
      open: status?.state === 'unknown' || !status ? undefined : status.state === 'open',
      hoursLabel: status && status.state !== 'unknown' ? status.label : undefined,
      ratingCount: own.length,
      recentCount: recent.length,
      recentCrowd: recent.length
        ? Math.round(recent.reduce((sum, rating) => sum + rating.crowdRating, 0) / recent.length)
        : undefined,
      latestComment: latest ? { text: latest.description.trim(), minutesAgo: minutesAgo(latest) } : undefined,
    };
  });
}

/** Hours, recent activity, rating and the newest comment, minus what a reason already says. */
function detailsFor(facts: SpaceFacts, met: Criterion[]): string[] {
  const details: string[] = [];
  const keys = new Set(met.map((criterion) => criterion.key));
  if (facts.hoursLabel && !keys.has('open')) details.push(facts.hoursLabel);
  if (facts.recentCount > 0 && !keys.has('not-busy')) {
    details.push(
      `${facts.recentCount} rating${facts.recentCount === 1 ? '' : 's'} in the last hour, about ${facts.recentCrowd}% full`,
    );
  }
  const { overallRating } = facts.space;
  if (overallRating > 0) {
    const count = facts.ratingCount ? ` from ${facts.ratingCount} rating${facts.ratingCount === 1 ? '' : 's'}` : '';
    details.push(`Rated ${overallRating.toFixed(1)} / 5${count}`);
  }
  if (facts.latestComment) {
    const { text, minutesAgo } = facts.latestComment;
    const short = text.length > 80 ? `${text.slice(0, 77).trimEnd()}…` : text;
    details.push(`“${short}” (${formatMinutesAgo(minutesAgo)})`);
  }
  return details;
}

function toRecommendation(facts: SpaceFacts, criteria: Criterion[]): SpotRecommendation {
  const met = criteria.filter((criterion) => criterion.test(facts));
  return {
    space: facts.space,
    reasons: met.map((criterion) => criterion.reason(facts)),
    missing: criteria.filter((criterion) => !met.includes(criterion)).map((criterion) => criterion.label),
    details: detailsFor(facts, met),
  };
}

export function answerSpotQuery(
  rawQuery: string,
  spaces: Space[],
  { locations = [], ratings = [], now = new Date(), previous = null }: SpotAgentContext = {},
): SpotAgentResponse {
  const query = rawQuery.trim().toLowerCase().replace(/’/g, "'");
  const allLocations = locations.length
    ? locations
    : spaces.map((space) => getLocationById(space.locationId)).filter((l): l is Location => !!l);
  const facts = gatherFacts(spaces, allLocations, ratings, now);

  const asked: Criterion[] = CRITERIA.filter(
    (criterion) => criterion.keywords.some((keyword) => hasPhrase(query, keyword)) && !criterion.unless?.test(query),
  );
  const place = placeCriterion(query, allLocations, facts);
  if (place) asked.push(place);

  const followUp =
    !!previous && previous.criteria.length > 0 && (FOLLOW_UP_START.test(query) || FOLLOW_UP_WORDS.test(query));
  const showOthers = followUp && SHOW_OTHERS.test(query);

  // A follow-up keeps what was asked before, except where the new question
  // replaces it (a new kind of place or a new building).
  const criteria = [...asked];
  if (followUp && previous) {
    const newGroups = new Set(asked.map((criterion) => criterion.group).filter(Boolean));
    for (const saved of previous.criteria) {
      const criterion = criterionFromKey(saved.key, saved.label, allLocations);
      if (!criterion || (criterion.group && newGroups.has(criterion.group))) continue;
      if (!criteria.some((item) => item.key === criterion.key)) criteria.push(criterion);
    }
  }
  const excluded = new Set(showOthers && previous ? previous.shownSpaceIds : []);
  const candidates = facts.filter((item) => !excluded.has(item.space.id));
  const conversation = (shown: SpotRecommendation[]): SpotConversation => ({
    criteria: criteria.map(({ key, label }) => ({ key, label })),
    shownSpaceIds: [...excluded, ...shown.map((item) => item.space.id)],
  });

  if (criteria.length === 0) {
    // "Best spot on campus" asks for the top-rated spots; anything else we
    // couldn't read still gets them, with tips on what to ask.
    const best = BEST_WORDS.test(query);
    const fallback = [...candidates]
      .sort((a, b) => b.space.overallRating - a.space.overallRating)
      .slice(0, best ? 3 : 2)
      .map((item) => toRecommendation(item, []));
    return {
      query: rawQuery,
      message: best
        ? 'Here are the top-rated spots on campus right now:'
        : "I couldn't tell what you need yet. Try words like quiet, social, coffee, busy, whiteboards, " +
          'a group room, or a building name. Meanwhile, here are the top-rated spots:',
      recommendations: fallback,
      exactMatch: best,
      followUp: false,
      conversation: conversation(fallback),
    };
  }

  // Among equally good spots, ones inside the building asked about come first.
  const placeId = criteria.find((criterion) => /^(in|near):/.test(criterion.key))?.key.split(':')[1];
  const inPlace = (item: SpaceFacts) => placeId !== undefined && String(item.space.locationId) === placeId;
  const scored = candidates
    .map((item) => ({ item, score: criteria.filter((criterion) => criterion.test(item)).length }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(inPlace(b.item)) - Number(inPlace(a.item)) ||
        b.item.space.overallRating - a.item.space.overallRating,
    );

  const wanted = criteria.map((criterion) => criterion.label).join(', ');
  const lead = followUp ? `Updated your search (${wanted}). ` : '';
  const exact = scored.filter((entry) => entry.score === criteria.length).slice(0, 3);

  if (exact.length > 0) {
    const recommendations = exact.map((entry) => toRecommendation(entry.item, criteria));
    const fit = `${exact.length === 1 ? 'is the spot' : 'are the spots'} that fit`;
    return {
      query: rawQuery,
      message: followUp ? `${lead}Here ${fit}:` : `Here ${fit} what you asked for (${wanted}):`,
      recommendations,
      exactMatch: true,
      followUp,
      conversation: conversation(recommendations),
    };
  }

  const partial = scored.filter((entry) => entry.score > 0).slice(0, 2);
  const recommendations = partial.map((entry) => toRecommendation(entry.item, criteria));
  const message =
    recommendations.length === 0
      ? `${lead}No ${showOthers ? 'other ' : ''}spot has any of that right now. Try asking for something else.`
      : `${lead}No spot matches everything right now. ${recommendations[0].space.description} is the closest match. ` +
        `Try relaxing: ${recommendations[0].missing.join(', ')}.`;
  return {
    query: rawQuery,
    message,
    recommendations,
    exactMatch: false,
    followUp,
    conversation: conversation(recommendations),
  };
}

export async function askSpotAgent(
  query: string,
  spaces: Space[],
  { delayMs = 700, ...context }: SpotAgentContext & { delayMs?: number } = {},
): Promise<SpotAgentResponse> {
  // Simulated thinking time so the UI behaves like a real network-backed agent.
  await new Promise((resolve) => setTimeout(resolve, delayMs));
  return answerSpotQuery(query, spaces, context);
}

/** Example questions shown as chips before the student asks anything. */
export const STARTER_PROMPTS = [
  'Quiet study spot open now',
  'Coffee near Hekman',
  'Group room with whiteboards',
  'Somewhere not crowded',
];

/** Quick refinements shown under an answer. */
export const FOLLOW_UP_PROMPTS = ['Something quieter', 'Less busy', 'Show me others'];

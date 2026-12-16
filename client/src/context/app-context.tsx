import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from 'react';

import { initialFavorites } from '@/data/favorites';
import { locations as baseLocations } from '@/data/locations';
import { initialRatings } from '@/data/ratings';
import { spaces as baseSpaces } from '@/data/spaces';
import { createInitialSuggestions } from '@/data/suggestions';
import { ApiError, onAuthSessionChange, setAuthSession } from '@/services/api-client';
import { logIn as logInOnServer, type AuthResult } from '@/services/auth-api';
import {
  createFavorite,
  createSpotSuggestion,
  deleteFavorite,
  deleteRating as deleteServerRating,
  deleteSpotSuggestion,
  fetchFavorites,
  fetchMyRatingVotes,
  fetchRatings,
  fetchSpotSuggestions,
  setRatingVote,
  submitRating,
  updateRating,
  updateUser,
} from '@/services/campus-api';
import type {
  AppSettings,
  Favorites,
  Location,
  NewRatingInput,
  NewSuggestionInput,
  Rating,
  RatingChanges,
  Space,
  SpotSuggestion,
  SuggestionVote,
  User,
  Vote,
} from '@/types';
import { isCalvinEmail } from '@/utils/verification';
import { hasSuggestedToday } from '@/utils/suggestions';
import { withLiveMetrics } from '@/utils/live-metrics';
import { applyRatingChanges } from '@/utils/rating-edit';

export const ACCOUNT_DELETION_DELAY_MS = 7 * 24 * 60 * 60 * 1000;

/** How often the app reloads ratings, so the live feed shows other students' new ones. */
export const RATINGS_REFRESH_MS = 30 * 1000;

/** How long a just-submitted rating is kept while the server may not list it yet. */
const PENDING_RATING_MS = 60 * 1000;

const DEFAULT_SETTINGS: AppSettings = {
  geolocation: true,
  anonymousMode: false,
  capacityAlerts: true,
};

interface AppContextValue {
  account: User | null;
  /** The verified Calvin email of the signed-in account, or null when there is no verified account. */
  calvinEmail: string | null;
  /**
   * Logs in with the server. Resolves to null on success, or to the problem
   * to show; `needsCode` means the email hasn't been confirmed yet.
   */
  logIn: (email: string, password: string) => Promise<LogInError | null>;
  /** Starts the session from a successful sign-up code check or log-in. */
  startSession: (result: AuthResult) => void;
  logOut: () => void;
  requestAccountDeletion: () => void;
  cancelAccountDeletion: () => void;
  finalizeAccountDeletion: () => void;
  locations: Location[];
  spaces: Space[];
  ratings: Rating[];
  addRating: (input: NewRatingInput) => void;
  /**
   * Likes (1) or dislikes (-1) a rating. Tapping the same one again removes
   * your vote; tapping the other switches it. One vote per student per rating,
   * including your own.
   */
  voteOnRating: (id: number, vote: 1 | -1) => void;
  /** Updates a rating's comment count after a comment is added or deleted. */
  setCommentCount: (ratingId: number, count: number) => void;
  deleteRating: (id: number) => void;
  /** Change one of your own ratings (any field but the space). */
  editRating: (id: number, changes: RatingChanges) => void;
  /** Show or hide the author of one of your own ratings. */
  setRatingAnonymous: (id: number, isAnonymous: boolean) => void;
  /** Reloads every student's ratings from the server (also done every 30 seconds). */
  refreshRatings: () => Promise<void>;
  suggestions: SpotSuggestion[];
  suggestionVotes: SuggestionVote[];
  submitSuggestion: (input: NewSuggestionInput) => string | null;
  voteOnSuggestion: (id: number, vote: 1 | -1) => void;
  /** Deletes one of your own suggestions. */
  deleteSuggestion: (id: number) => void;
  favorites: Favorites[];
  toggleFavorite: (space: Space) => void;
  removeFavorite: (spaceId: number) => void;
  isFavorite: (spaceId: number) => boolean;
  settings: AppSettings;
  toggleSetting: (key: keyof AppSettings) => void;
  /** Message for a failed server sync, or null when there is none. */
  serverError: string | null;
  /** Dismisses the current server error message. */
  clearServerError: () => void;
  /** Confirmation shown after a rating or suggestion is submitted, or null. */
  successNotice: SuccessNotice | null;
  /** Dismisses the current confirmation. */
  clearSuccessNotice: () => void;
}

/** Why a log-in failed. */
export interface LogInError {
  message: string;
  /** The account exists but its email hasn't been confirmed with the code. */
  needsCode?: boolean;
}

/** A confirmation message; the id changes each time, so repeats show again. */
export interface SuccessNotice {
  id: number;
  message: string;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

// Module-level counter used to generate unique ids for locally created
// suggestions (there is no write endpoint yet). It starts above the highest
// seeded id so locally created rows never collide with mock data.
let suggestionIdCounter = Math.max(0, ...createInitialSuggestions().map((suggestion) => suggestion.id));

/** "jane.doe@calvin.edu" -> ["Jane", "Doe"] (first and last name parts). */
export function namePartsFromEmail(email: string): [string, string | null] {
  const parts = email
    .split('@')[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1));
  return [parts[0] ?? '', parts[1] ?? null];
}

/** "jane.doe@calvin.edu" -> "Jane Doe" */
export function nameFromEmail(email: string): string {
  return namePartsFromEmail(email).filter(Boolean).join(' ');
}

/**
 * Provides all app-wide state (account, ratings, suggestions, favorites,
 * settings) to the component tree via context.
 *
 * Accounts are real: log-in goes to the server (Supabase Auth), and the
 * session's access token is sent with every write. Writes update the screen
 * at once and are reverted if the server refuses them.
 */
export function AppProvider({ children, serverAvailable = false }: PropsWithChildren & { serverAvailable?: boolean }) {
  const [account, setAccount] = useState<User | null>(null);
  const [ratings, setRatings] = useState<Rating[]>(initialRatings);
  // How the signed-in student voted on each rating (rating id -> 1 or -1).
  // Kept apart from the ratings so a refresh from the server (which doesn't
  // know who is asking) doesn't lose them.
  const [myVotes, setMyVotes] = useState<Record<number, 1 | -1>>({});
  // The ratings as loaded, kept so live metrics can tell what changed since.
  const [loadedRatings] = useState<Rating[]>(initialRatings);
  // Next id for a locally created rating. Read from initialRatings at mount, not
  // at import, because loadCampusData may replace them with the server's
  // ratings (and higher ids) after this module is loaded.
  const ratingIdCounter = useRef(Math.max(0, ...initialRatings.map((rating) => rating.id)));
  const [suggestions, setSuggestions] = useState<SpotSuggestion[]>(() => createInitialSuggestions());
  const [suggestionVotes, setSuggestionVotes] = useState<SuggestionVote[]>([]);
  const [favorites, setFavorites] = useState<Favorites[]>(initialFavorites);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  // Message shown to the user when a server sync fails and a change is reverted.
  const [serverError, setServerError] = useState<string | null>(null);

  const calvinEmail = account?.email ?? null;

  const clearServerError = useCallback(() => setServerError(null), []);

  // Confirmation shown after a rating or suggestion is submitted (usability
  // testing: students weren't sure their rating had gone through).
  const [successNotice, setSuccessNotice] = useState<SuccessNotice | null>(null);
  const showSuccess = useCallback((message: string) => {
    setSuccessNotice((prev) => ({ id: (prev?.id ?? 0) + 1, message }));
  }, []);
  const clearSuccessNotice = useCallback(() => setSuccessNotice(null), []);

  // Starts a session: remembers the tokens for writes, shows the account, and
  // loads the student's favorites and preferences from the server.
  const startSession = useCallback(
    ({ user, session }: AuthResult) => {
      setAuthSession(session);
      setAccount({ ...user, deletionScheduledFor: user.deletionScheduledFor ?? null });
      setSettings((prev) => ({
        ...prev,
        anonymousMode: Boolean(user.isAnonymous),
        capacityAlerts: Boolean(user.allowsNotifications),
      }));
      if (serverAvailable) {
        fetchFavorites(user.id)
          .then(setFavorites)
          .catch((error) => console.warn('Failed to load favorites from server:', error));
        fetchMyRatingVotes()
          .then((votes) => setMyVotes(Object.fromEntries(votes.map((vote) => [vote.ratingId, vote.vote ?? 1]))))
          .catch((error) => console.warn('Failed to load your votes from server:', error));
      }
    },
    [serverAvailable],
  );

  // Log-in checks the password on the server (Supabase compares it with the
  // stored hash). There is no offline log-in.
  const logIn = useCallback(
    async (email: string, password: string): Promise<LogInError | null> => {
      if (!isCalvinEmail(email)) return { message: 'Please enter a valid @calvin.edu email.' };
      if (!password) return { message: 'Please enter your password.' };

      try {
        startSession(await logInOnServer(email.trim().toLowerCase(), password));
        return null;
      } catch (error) {
        if (error instanceof ApiError) {
          return { message: error.message, needsCode: error.status === 403 && error.field === 'code' };
        }
        console.warn('Log-in failed:', error);
        return { message: 'Something went wrong logging in. Please try again.' };
      }
    },
    [startSession],
  );

  const logOut = useCallback(() => {
    setAuthSession(null);
    setAccount(null);
    setMyVotes({});
  }, []);

  // When the session can't be renewed, log out and say why.
  useEffect(() => {
    onAuthSessionChange((session) => {
      if (session) return;
      setAccount(null);
      setServerError('Your session expired. Please log in again.');
    });
    return () => onAuthSessionChange(null);
  }, []);

  const requestAccountDeletion = useCallback(() => {
    setAccount((prev) =>
      prev ? { ...prev, deletionScheduledFor: new Date(Date.now() + ACCOUNT_DELETION_DELAY_MS).toISOString() } : prev,
    );
  }, []);

  const cancelAccountDeletion = useCallback(() => {
    setAccount((prev) => (prev ? { ...prev, deletionScheduledFor: null } : prev));
  }, []);

  // Permanently removes account information. Ratings stay, but lose their owner and show as anonymous.
  const finalizeAccountDeletion = useCallback(() => {
    if (!account) return;
    // Keep the ratings, but hide who wrote them.
    setRatings((prev) =>
      prev.map((rating) => (rating.userId === account.id ? { ...rating, isAnonymous: true } : rating)),
    );
    setFavorites([]);
    setSettings(DEFAULT_SETTINGS);
    setMyVotes({});
    setAuthSession(null);
    setAccount(null);
  }, [account]);

  useEffect(() => {
    if (!account?.deletionScheduledFor) return;
    const delay = new Date(account.deletionScheduledFor).getTime() - Date.now();
    const timer = setTimeout(finalizeAccountDeletion, Math.max(delay, 0));
    return () => clearTimeout(timer);
  }, [account?.deletionScheduledFor, finalizeAccountDeletion]);

  // Adds a rating only if the user is logged in; new ratings are prepended so
  // the most recent appears first. Anonymous Mode at submit time is recorded.
  // The local state updates immediately (assume it worked); if the server sync
  // fails, the rating is removed again and the user is notified.
  const addRating = useCallback(
    (input: NewRatingInput) => {
      if (!account) {
        return;
      }

      ratingIdCounter.current += 1;
      const createdAt = new Date().toISOString();
      const newRating: Rating = {
        id: ratingIdCounter.current,
        userId: account.id,
        spaceId: input.spaceId,
        createdAt,
        // A rating without a picked time is about now.
        visitedAt: input.visitedAt ?? createdAt,
        title: input.title?.trim() || null,
        numStars: input.numStars,
        crowdRating: input.crowdRating,
        perceivedNoise: input.perceivedNoise,
        description: input.description ?? '',
        numUpvotes: 0,
        // The choice made on the form; Anonymous Mode is only its starting value.
        isAnonymous: input.isAnonymous ?? settings.anonymousMode,
      };
      setRatings((prev) => [newRating, ...prev]);
      showSuccess('Rating received');

      if (serverAvailable) {
        submitRating({
          ...input,
          description: newRating.description,
          isAnonymous: newRating.isAnonymous,
          title: newRating.title ?? undefined,
        })
          .then((saved) => {
            // Use the server's id, so later changes and deletes find the row.
            if (!saved?.id) return;
            setRatings((prev) =>
              prev.map((rating) =>
                rating.id === newRating.id
                  ? { ...rating, id: saved.id, createdAt: saved.createdAt, visitedAt: saved.visitedAt ?? rating.visitedAt }
                  : rating,
              ),
            );
          })
          .catch((error) => {
          // Revert the optimistic add and tell the user.
            setRatings((prev) => prev.filter((rating) => rating.id !== newRating.id));
            setSuccessNotice(null);
            setServerError('Your rating could not be saved. Please try again.');
            console.warn('Failed to sync rating to server:', error);
          });
      }
    },
    [account, settings.anonymousMode, serverAvailable, showSuccess],
  );

  // Likes or dislikes a rating; the same vote again removes it, the other
  // switches it. The local state updates immediately (assume it worked); if
  // the server sync fails, the counts and your vote are changed back and the
  // user is notified.
  const voteOnRating = useCallback(
    (id: number, vote: 1 | -1) => {
      if (!account) return;
      const previous = ratings.find((rating) => rating.id === id);
      if (!previous) return;
      const before = (myVotes[id] ?? 0) as Vote;
      const after: Vote = before === vote ? 0 : vote;
      const count = (value: Vote) => ({ up: value === 1 ? 1 : 0, down: value === -1 ? 1 : 0 });

      setMyVotes((prev) => {
        const next = { ...prev };
        if (after === 0) delete next[id];
        else next[id] = after;
        return next;
      });
      setRatings((prev) =>
        prev.map((rating) =>
          rating.id === id
            ? {
                ...rating,
                numUpvotes: Math.max(0, rating.numUpvotes - count(before).up + count(after).up),
                numDownvotes: Math.max(0, (rating.numDownvotes ?? 0) - count(before).down + count(after).down),
              }
            : rating,
        ),
      );

      if (serverAvailable) {
        setRatingVote(id, after)
          .then((saved) => {
            // Trust the server's counts, which come from the vote rows.
            if (saved?.id !== id) return;
            setRatings((prev) =>
              prev.map((rating) =>
                rating.id === id
                  ? { ...rating, numUpvotes: saved.numUpvotes, numDownvotes: saved.numDownvotes ?? 0 }
                  : rating,
              ),
            );
          })
          .catch((error) => {
            setMyVotes((prev) => {
              const next = { ...prev };
              if (before === 0) delete next[id];
              else next[id] = before;
              return next;
            });
            setRatings((prev) => prev.map((rating) => (rating.id === id ? previous : rating)));
            setServerError('Your vote could not be saved. Please try again.');
            console.warn('Failed to sync rating vote to server:', error);
          });
      }
    },
    [account, ratings, myVotes, serverAvailable],
  );

  const setCommentCount = useCallback((ratingId: number, count: number) => {
    setRatings((prev) => prev.map((rating) => (rating.id === ratingId ? { ...rating, numComments: count } : rating)));
  }, []);

  // Edits one of the signed-in student's ratings. The local state updates
  // immediately; the server's saved copy replaces it when it arrives, and if
  // the sync fails the rating is changed back and the user is notified.
  const editRating = useCallback(
    (id: number, changes: RatingChanges) => {
      if (!account || Object.keys(changes).length === 0) return;
      const own = (rating: Rating) => rating.id === id && rating.userId === account.id;
      const previous = ratings.find(own);
      if (!previous) return;
      setRatings((prev) => prev.map((rating) => (own(rating) ? applyRatingChanges(rating, changes, new Date()) : rating)));

      if (serverAvailable) {
        updateRating(id, changes)
          .then((saved) => {
            if (saved?.id === id) {
              setRatings((prev) => prev.map((rating) => (own(rating) ? { ...rating, ...saved } : rating)));
            }
          })
          .catch((error) => {
            setRatings((prev) => prev.map((rating) => (own(rating) ? previous : rating)));
            setServerError('Your change could not be saved. Please try again.');
            console.warn('Failed to sync rating edit to server:', error);
          });
      }
    },
    [account, ratings, serverAvailable],
  );

  const setRatingAnonymous = useCallback(
    (id: number, isAnonymous: boolean) => editRating(id, { isAnonymous }),
    [editRating],
  );

  // Removes the rating with the given id, but only if the current user owns it.
  // The local state updates immediately (assume it worked); if the server sync
  // fails, the rating is restored and the user is notified.
  const deleteRating = useCallback(
    (id: number) => {
      if (!account) return;
      const removed = ratings.find((rating) => rating.id === id && rating.userId === account.id);
      setRatings((prev) => prev.filter((rating) => !(rating.id === id && rating.userId === account.id)));

      if (serverAvailable && removed) {
        deleteServerRating(id).catch((error) => {
          // Revert the optimistic delete and tell the user.
          setRatings((prev) =>
            [...prev, removed].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
          );
          setServerError('Your rating could not be deleted. Please try again.');
          console.warn('Failed to sync rating deletion to server:', error);
        });
      }
    },
    [account, ratings, serverAvailable],
  );

  // Reloads every student's ratings from the server. Your own ratings from the
  // last minute that the server doesn't list yet (still being saved) are kept.
  const accountId = account?.id;
  const refreshRatings = useCallback(async () => {
    if (!serverAvailable) return;
    try {
      const fresh = await fetchRatings();
      setRatings((prev) => {
        const freshIds = new Set(fresh.map((rating) => rating.id));
        const cutoff = Date.now() - PENDING_RATING_MS;
        const pending = prev.filter(
          (rating) =>
            !freshIds.has(rating.id) &&
            rating.userId === accountId &&
            new Date(rating.createdAt).getTime() > cutoff,
        );
        return [...pending, ...fresh].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
      });
    } catch (error) {
      console.warn('Failed to refresh ratings from server:', error);
    }
  }, [serverAvailable, accountId]);

  // Keep ratings current while the app is open.
  useEffect(() => {
    if (!serverAvailable) return;
    const timer = setInterval(refreshRatings, RATINGS_REFRESH_MS);
    return () => clearInterval(timer);
  }, [serverAvailable, refreshRatings]);

  const locations = useMemo(() => baseLocations, []);

  // Students' real suggestions replace the demo ones once the server answers.
  useEffect(() => {
    if (!serverAvailable) return;
    let cancelled = false;
    fetchSpotSuggestions()
      .then((loaded) => {
        if (!cancelled && Array.isArray(loaded)) setSuggestions(loaded);
      })
      .catch((error) => console.warn('Failed to load suggestions from server:', error));
    return () => {
      cancelled = true;
    };
  }, [serverAvailable]);

  const submitSuggestion = useCallback(
    (input: NewSuggestionInput) => {
      if (!account) return 'Log in with your Calvin email to suggest a space.';
      if (hasSuggestedToday(suggestions, account.id)) return 'You can suggest one space per day. Try again tomorrow.';
      const name = input.name.trim();
      if (!name) return 'Please enter a name for the space.';

      // The building the student picked. Without one (older callers), fall back
      // to the first loaded location: the DB foreign key needs a valid id.
      const locationId = input.locationId ?? locations[0]?.id ?? 1;

      suggestionIdCounter += 1;
      const suggestion: SpotSuggestion = {
        id: suggestionIdCounter,
        userId: account?.id ?? 0,
        locationId,
        name,
        description: input.description.trim(),
        type: 'addition',
        createdAt: new Date().toISOString(),
        numUpvotes: 1,
        status: 'beingTested',
      };
      setSuggestions((prev) => [suggestion, ...prev]);
      showSuccess('Suggestion received');

      if (serverAvailable) {
        createSpotSuggestion({
          locationId,
          name,
          description: input.description.trim(),
          type: 'addition',
        })
          .then((saved) => {
            // Use the server's id, so the suggestion can be deleted later.
            if (saved && typeof saved.id === 'number') {
              setSuggestions((prev) => prev.map((entry) => (entry.id === suggestion.id ? { ...entry, id: saved.id } : entry)));
            }
          })
          .catch((error) => {
            // Revert the optimistic add and tell the user.
            setSuggestions((prev) => prev.filter((entry) => entry.id !== suggestion.id));
            setSuccessNotice(null);
            setServerError('Your suggestion could not be saved. Please try again.');
            console.warn('Failed to sync suggestion to server:', error);
          });
      }

      return null;
    },
    [suggestions, account, serverAvailable, locations, showSuccess],
  );

  const voteOnSuggestion = useCallback(
    (id: number, vote: 1 | -1) => {
      if (!account) return;
      const userId = account.id;
      setSuggestionVotes((prev) => {
        const existing = prev.find((v) => v.suggestionId === id && v.userId === userId);
        // Tapping the same vote again clears it.
        if (existing && existing.vote === vote) {
          return prev.filter((v) => !(v.suggestionId === id && v.userId === userId));
        }
        const next = existing
          ? prev.map((v) => (v.suggestionId === id && v.userId === userId ? { ...v, vote } : v))
          : [...prev, { suggestionId: id, userId, vote, createdAt: new Date().toISOString() }];
        return next;
      });
    },
    [account],
  );

  const deleteSuggestion = useCallback(
    (id: number) => {
      if (!account) return;
      const removed = suggestions.find((entry) => entry.id === id && entry.userId === account.id);
      if (!removed) return;
      setSuggestions((prev) => prev.filter((entry) => entry.id !== id));
      setSuggestionVotes((prev) => prev.filter((v) => v.suggestionId !== id));

      if (serverAvailable) {
        deleteSpotSuggestion(id).catch((error) => {
          // Revert the optimistic delete and tell the user.
          setSuggestions((prev) =>
            [...prev, removed].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
          );
          setServerError('Your suggestion could not be deleted. Please try again.');
          console.warn('Failed to sync suggestion deletion to server:', error);
        });
      }
    },
    [account, suggestions, serverAvailable],
  );

  // Spaces with their rating, crowd level, and noise kept in step with ratings
  // added or deleted since the app loaded (see utils/live-metrics.ts).
  const spaces = useMemo(() => withLiveMetrics(baseSpaces, loadedRatings, ratings), [loadedRatings, ratings]);

  // The ratings as the screens see them: each carries how the signed-in
  // student voted on it, so the like and dislike buttons can show it.
  const ratingsWithVotes = useMemo(
    () => ratings.map((rating) => ({ ...rating, myVote: myVotes[rating.id] ?? 0 })),
    [ratings, myVotes],
  );

  // Adds the space to favorites if absent, or removes it if already present.
  // The local state updates immediately (assume it worked); if the server sync
  // fails, the change is reverted and the user is notified.
  const toggleFavorite = useCallback(
    (space: Space) => {
      const wasFavorite = favorites.some((favorite) => favorite.spaceId === space.id);
      const previousFavorites = favorites;

      setFavorites((prev) => {
        if (wasFavorite) {
          return prev.filter((favorite) => favorite.spaceId !== space.id);
        }
        return [
          ...prev,
          { userId: account?.id ?? 1, spaceId: space.id, createdAt: new Date().toISOString() },
        ];
      });

      if (serverAvailable && account) {
        const request = wasFavorite
          ? deleteFavorite(account.id, space.id)
          : createFavorite(space.id);
        request.catch((error) => {
          // Revert the optimistic change and tell the user.
          setFavorites(previousFavorites);
          setServerError(
            wasFavorite
              ? 'Your favorite could not be removed. Please try again.'
              : 'Your favorite could not be saved. Please try again.',
          );
          console.warn('Failed to sync favorite to server:', error);
        });
      }
    },
    [account, favorites, serverAvailable],
  );

  // Removes the favorite with the given space id.
  // The local state updates immediately (assume it worked); if the server sync
  // fails, the favorite is restored and the user is notified.
  const removeFavorite = useCallback(
    (spaceId: number) => {
      const removed = favorites.find((favorite) => favorite.spaceId === spaceId);
      setFavorites((prev) => prev.filter((favorite) => favorite.spaceId !== spaceId));

      if (serverAvailable && account && removed) {
        deleteFavorite(account.id, spaceId).catch((error) => {
          // Revert the optimistic delete and tell the user.
          setFavorites((prev) => [...prev, removed]);
          setServerError('Your favorite could not be removed. Please try again.');
          console.warn('Failed to sync favorite deletion to server:', error);
        });
      }
    },
    [account, favorites, serverAvailable],
  );

  // Whether the given space id is currently favorited.
  const isFavorite = useCallback(
    (spaceId: number) => favorites.some((favorite) => favorite.spaceId === spaceId),
    [favorites],
  );

  // Flips the boolean value of the given setting key. The local state updates
  // immediately (assume it worked); if the server sync fails, the setting is
  // reverted and the user is notified.
  const toggleSetting = useCallback(
    (key: keyof AppSettings) => {
      const previousSettings = settings;
      const nextValue = !settings[key];
      setSettings((prev) => ({ ...prev, [key]: nextValue }));

      if (serverAvailable && account) {
        // Map the client setting to the matching users-table column.
        const column =
          key === 'anonymousMode' ? 'isAnonymous' : key === 'capacityAlerts' ? 'allowsNotifications' : null;
        if (column) {
          updateUser(account.id, { [column]: nextValue }).catch((error) => {
            // Revert the optimistic change and tell the user.
            setSettings(previousSettings);
            setServerError('Your preference could not be saved. Please try again.');
            console.warn('Failed to sync preference to server:', error);
          });
        }
      }
    },
    [account, serverAvailable, settings],
  );

  const value = useMemo(
    () => ({
      account,
      calvinEmail,
      logIn,
      startSession,
      logOut,
      requestAccountDeletion,
      cancelAccountDeletion,
      finalizeAccountDeletion,
      locations,
      spaces,
      ratings: ratingsWithVotes,
      addRating,
      voteOnRating,
      setCommentCount,
      deleteRating,
      editRating,
      setRatingAnonymous,
      refreshRatings,
      suggestions,
      suggestionVotes,
      submitSuggestion,
      voteOnSuggestion,
      deleteSuggestion,
      favorites,
      toggleFavorite,
      removeFavorite,
      isFavorite,
      settings,
      toggleSetting,
      serverError,
      clearServerError,
      successNotice,
      clearSuccessNotice,
    }),
    [
      account,
      calvinEmail,
      logIn,
      startSession,
      logOut,
      requestAccountDeletion,
      cancelAccountDeletion,
      finalizeAccountDeletion,
      locations,
      spaces,
      ratingsWithVotes,
      addRating,
      voteOnRating,
      setCommentCount,
      deleteRating,
      editRating,
      setRatingAnonymous,
      refreshRatings,
      suggestions,
      suggestionVotes,
      submitSuggestion,
      voteOnSuggestion,
      deleteSuggestion,
      favorites,
      toggleFavorite,
      removeFavorite,
      isFavorite,
      settings,
      toggleSetting,
      serverError,
      clearServerError,
      successNotice,
      clearSuccessNotice,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

// Hook for consuming app state; throws if used outside an AppProvider so
// misuse fails loudly instead of silently returning undefined.
export function useAppData() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppData must be used within an AppProvider');
  }
  return context;
}

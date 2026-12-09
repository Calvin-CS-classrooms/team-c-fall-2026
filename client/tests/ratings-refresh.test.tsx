// Tests reloading ratings from the server (refreshRatings in app-context), which
// keeps the live feed current with other students' new ratings.
import { Pressable, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { AppProvider, RATINGS_REFRESH_MS, useAppData } from '@/context/app-context';
import { fetchRatings, submitRating } from '@/services/campus-api';
import type { Rating } from '@/types';

// Log-in needs no server: any @calvin.edu email logs in as user 1.
jest.mock('@/services/auth-api', () => jest.requireActual('./support/fake-auth-api'));

jest.mock('@/services/campus-api', () => ({
  ...jest.requireActual('@/services/campus-api'),
  fetchFavorites: jest.fn(() => Promise.resolve([])),
  fetchMyRatingVotes: jest.fn(() => Promise.resolve([])),
  fetchRatings: jest.fn(),
  submitRating: jest.fn(),
}));

const mockFetch = fetchRatings as jest.MockedFunction<typeof fetchRatings>;
const mockSubmit = submitRating as jest.MockedFunction<typeof submitRating>;

const fromServer: Rating = {
  id: 900,
  userId: 2,
  spaceId: 3,
  createdAt: new Date().toISOString(),
  numStars: 5,
  crowdRating: 10,
  perceivedNoise: 'whisper',
  description: 'Someone else just rated this',
  numUpvotes: 0,
};

function Probe() {
  const data = useAppData();
  return (
    <>
      <Pressable testID="log-in" onPress={() => data.logIn('emma.k@calvin.edu', 'password123')} />
      <Pressable
        testID="rate"
        onPress={() => data.addRating({ spaceId: 3, numStars: 4, crowdRating: 40, perceivedNoise: 'lowBuzz' })}
      />
      <Pressable testID="refresh" onPress={() => data.refreshRatings()} />
      <Text testID="ratings">{JSON.stringify(data.ratings.map((rating) => rating.id))}</Text>
    </>
  );
}

// Unmount after each test: with the server "up", the app refreshes ratings on
// a timer, and a provider left mounted keeps Jest from exiting.
const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach((renderer) => renderer.unmount()));
});

function render(serverAvailable: boolean) {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <AppProvider serverAvailable={serverAvailable}>
        <Probe />
      </AppProvider>,
    );
  });
  mounted.push(renderer);
  return renderer;
}

const ratingIds = (renderer: ReactTestRenderer): number[] =>
  JSON.parse(renderer.root.findByProps({ testID: 'ratings' }).props.children);

beforeEach(() => {
  jest.clearAllMocks();
  mockFetch.mockResolvedValue([fromServer]);
});

it("replaces the ratings with the server's, so new ones from other students show", async () => {
  const renderer = render(true);

  await act(async () => {
    await renderer.root.findByProps({ testID: 'refresh' }).props.onPress();
  });

  expect(ratingIds(renderer)).toEqual([900]);
});

it('keeps your own rating that the server is still saving', async () => {
  mockSubmit.mockReturnValue(new Promise(() => {}));
  const renderer = render(true);
  await act(async () => {
    await renderer.root.findByProps({ testID: 'log-in' }).props.onPress();
  });
  act(() => renderer.root.findByProps({ testID: 'rate' }).props.onPress());
  const [pendingId] = ratingIds(renderer);

  await act(async () => {
    await renderer.root.findByProps({ testID: 'refresh' }).props.onPress();
  });

  expect(ratingIds(renderer)).toEqual(expect.arrayContaining([pendingId, 900]));
});

it(`reloads by itself every ${RATINGS_REFRESH_MS / 1000} seconds`, async () => {
  jest.useFakeTimers();
  try {
    render(true);
    expect(mockFetch).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(RATINGS_REFRESH_MS);
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
  } finally {
    jest.useRealTimers();
  }
});

it('does nothing without the server', async () => {
  const renderer = render(false);
  const before = ratingIds(renderer);

  await act(async () => {
    await renderer.root.findByProps({ testID: 'refresh' }).props.onPress();
  });

  expect(mockFetch).not.toHaveBeenCalled();
  expect(ratingIds(renderer)).toEqual(before);
});

it('keeps the ratings when the server fails', async () => {
  mockFetch.mockRejectedValue(new Error('offline'));
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const renderer = render(true);
  const before = ratingIds(renderer);

  await act(async () => {
    await renderer.root.findByProps({ testID: 'refresh' }).props.onPress();
  });

  expect(ratingIds(renderer)).toEqual(before);
  warn.mockRestore();
});

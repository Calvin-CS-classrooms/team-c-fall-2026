// Tests liking and disliking a rating while the server is available: the vote
// is sent to the server, the server's counts are trusted, and a failed sync is
// reverted.
import { Pressable, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { AppProvider, useAppData } from '@/context/app-context';
import { fetchMyRatingVotes, setRatingVote } from '@/services/campus-api';
import type { Rating } from '@/types';

// Log-in needs no server: any @calvin.edu email logs in as user 1.
jest.mock('@/services/auth-api', () => jest.requireActual('./support/fake-auth-api'));

jest.mock('@/services/campus-api', () => ({
  ...jest.requireActual('@/services/campus-api'),
  fetchFavorites: jest.fn(() => Promise.resolve([])),
  fetchMyRatingVotes: jest.fn(() => Promise.resolve([])),
  fetchSpotSuggestions: jest.fn(() => new Promise(() => {})),
  setRatingVote: jest.fn(),
}));

const mockVotes = fetchMyRatingVotes as jest.MockedFunction<typeof fetchMyRatingVotes>;
const mockSetVote = setRatingVote as jest.MockedFunction<typeof setRatingVote>;

function Probe() {
  const data = useAppData();
  const first = data.ratings[0];
  return (
    <>
      <Pressable testID="log-in" onPress={() => data.logIn('emma.k@calvin.edu', 'password123')} />
      <Pressable testID="like" onPress={() => first && data.voteOnRating(first.id, 1)} />
      <Pressable testID="dislike" onPress={() => first && data.voteOnRating(first.id, -1)} />
      <Text testID="likes">{first?.numUpvotes}</Text>
      <Text testID="dislikes">{first?.numDownvotes ?? 0}</Text>
      <Text testID="my-vote">{String(first?.myVote ?? 0)}</Text>
      <Text testID="error">{data.serverError ?? 'none'}</Text>
    </>
  );
}

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach((renderer) => renderer.unmount()));
});

function render() {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <AppProvider serverAvailable>
        <Probe />
      </AppProvider>,
    );
  });
  mounted.push(renderer);
  return renderer;
}

const node = (renderer: ReactTestRenderer, testID: string) => renderer.root.findByProps({ testID });
const number = (renderer: ReactTestRenderer, testID: string) => Number(node(renderer, testID).props.children);

async function logIn(renderer: ReactTestRenderer) {
  await act(async () => {
    await node(renderer, 'log-in').props.onPress();
  });
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockVotes.mockResolvedValue([]);
});

afterEach(() => {
  jest.restoreAllMocks();
});

it('sends a like and uses the counts the server returns', async () => {
  const renderer = render();
  await logIn(renderer);
  const likes = number(renderer, 'likes');
  mockSetVote.mockResolvedValue({ id: 1, numUpvotes: likes + 5, numDownvotes: 2 } as Rating);

  act(() => node(renderer, 'like').props.onPress());
  expect(node(renderer, 'my-vote').props.children).toBe('1');
  await flush();

  expect(mockSetVote).toHaveBeenCalledWith(1, 1);
  expect(number(renderer, 'likes')).toBe(likes + 5);
  expect(number(renderer, 'dislikes')).toBe(2);
  expect(node(renderer, 'error').props.children).toBe('none');
});

it('switches a like to a dislike, then removes it', async () => {
  const renderer = render();
  await logIn(renderer);
  mockSetVote.mockImplementation((id) => new Promise(() => void id));

  act(() => node(renderer, 'like').props.onPress());
  act(() => node(renderer, 'dislike').props.onPress());
  expect(mockSetVote).toHaveBeenLastCalledWith(1, -1);
  expect(node(renderer, 'my-vote').props.children).toBe('-1');

  act(() => node(renderer, 'dislike').props.onPress());
  expect(mockSetVote).toHaveBeenLastCalledWith(1, 0);
  expect(node(renderer, 'my-vote').props.children).toBe('0');
});

it('shows how you voted when you log in, including dislikes', async () => {
  mockVotes.mockResolvedValue([{ ratingId: 1, userId: 1, vote: -1, createdAt: '2026-12-08T12:00:00Z' }]);
  const renderer = render();
  await logIn(renderer);
  await flush();

  expect(node(renderer, 'my-vote').props.children).toBe('-1');
});

it('treats older votes without a direction as likes', async () => {
  mockVotes.mockResolvedValue([{ ratingId: 1, userId: 1, createdAt: '2026-12-08T12:00:00Z' }]);
  const renderer = render();
  await logIn(renderer);
  await flush();

  expect(node(renderer, 'my-vote').props.children).toBe('1');
});

it('reverts the vote and tells the user when the server rejects it', async () => {
  const renderer = render();
  await logIn(renderer);
  const likes = number(renderer, 'likes');
  mockSetVote.mockRejectedValue(new Error('API returned 500'));

  act(() => node(renderer, 'like').props.onPress());
  expect(number(renderer, 'likes')).toBe(likes + 1);
  await flush();

  expect(number(renderer, 'likes')).toBe(likes);
  expect(node(renderer, 'my-vote').props.children).toBe('0');
  expect(node(renderer, 'error').props.children).toBe('Your vote could not be saved. Please try again.');
});

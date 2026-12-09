// Tests upvoting a rating while the server is available: the vote is sent to
// the server, the server's count is trusted, and a failed sync is reverted.
import { Pressable, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { AppProvider, useAppData } from '@/context/app-context';
import { fetchMyRatingVotes, removeRatingUpvote, upvoteRating } from '@/services/campus-api';
import type { Rating } from '@/types';

// Log-in needs no server: any @calvin.edu email logs in as user 1.
jest.mock('@/services/auth-api', () => jest.requireActual('./support/fake-auth-api'));

jest.mock('@/services/campus-api', () => ({
  ...jest.requireActual('@/services/campus-api'),
  fetchFavorites: jest.fn(() => Promise.resolve([])),
  fetchMyRatingVotes: jest.fn(() => Promise.resolve([])),
  upvoteRating: jest.fn(),
  removeRatingUpvote: jest.fn(),
}));

const mockVotes = fetchMyRatingVotes as jest.MockedFunction<typeof fetchMyRatingVotes>;
const mockUpvote = upvoteRating as jest.MockedFunction<typeof upvoteRating>;
const mockRemove = removeRatingUpvote as jest.MockedFunction<typeof removeRatingUpvote>;

function Probe() {
  const data = useAppData();
  const first = data.ratings[0];
  return (
    <>
      <Pressable testID="log-in" onPress={() => data.logIn('emma.k@calvin.edu', 'password123')} />
      <Pressable testID="upvote" onPress={() => first && data.markHelpful(first.id)} />
      <Text testID="count">{first?.numUpvotes}</Text>
      <Text testID="upvoted">{String(first?.hasUpvoted ?? false)}</Text>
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

it('sends an upvote and uses the count the server returns', async () => {
  const renderer = render();
  await logIn(renderer);
  const before = Number(node(renderer, 'count').props.children);
  mockUpvote.mockResolvedValue({ id: 1, numUpvotes: before + 1 } as Rating);

  act(() => node(renderer, 'upvote').props.onPress());
  expect(node(renderer, 'upvoted').props.children).toBe('true');

  await flush();

  expect(mockUpvote).toHaveBeenCalledWith(1);
  expect(node(renderer, 'count').props.children).toBe(before + 1);
  expect(node(renderer, 'error').props.children).toBe('none');
});

it('removes the upvote on a second tap', async () => {
  const renderer = render();
  await logIn(renderer);
  const before = Number(node(renderer, 'count').props.children);
  mockUpvote.mockResolvedValue({ id: 1, numUpvotes: before + 1 } as Rating);
  mockRemove.mockResolvedValue({ id: 1, numUpvotes: before } as Rating);

  act(() => node(renderer, 'upvote').props.onPress());
  await flush();
  act(() => node(renderer, 'upvote').props.onPress());
  await flush();

  expect(mockRemove).toHaveBeenCalledWith(1);
  expect(node(renderer, 'count').props.children).toBe(before);
  expect(node(renderer, 'upvoted').props.children).toBe('false');
});

it('marks ratings you already upvoted when you log in', async () => {
  mockVotes.mockResolvedValue([{ ratingId: 1, userId: 1, createdAt: '2026-12-08T12:00:00Z' }]);
  const renderer = render();
  await logIn(renderer);
  await flush();

  expect(node(renderer, 'upvoted').props.children).toBe('true');
});

it('reverts the upvote and tells the user when the server rejects it', async () => {
  const renderer = render();
  await logIn(renderer);
  const before = Number(node(renderer, 'count').props.children);
  mockUpvote.mockRejectedValue(new Error('API returned 500'));

  act(() => node(renderer, 'upvote').props.onPress());
  expect(node(renderer, 'count').props.children).toBe(before + 1);

  await flush();

  expect(node(renderer, 'count').props.children).toBe(before);
  expect(node(renderer, 'upvoted').props.children).toBe('false');
  expect(node(renderer, 'error').props.children).toBe('Your upvote could not be saved. Please try again.');
});

it('reverts a removed upvote when the server rejects it', async () => {
  mockVotes.mockResolvedValue([{ ratingId: 1, userId: 1, createdAt: '2026-12-08T12:00:00Z' }]);
  const renderer = render();
  await logIn(renderer);
  await flush();
  const before = Number(node(renderer, 'count').props.children);
  mockRemove.mockRejectedValue(new Error('API returned 500'));

  act(() => node(renderer, 'upvote').props.onPress());
  await flush();

  expect(node(renderer, 'count').props.children).toBe(before);
  expect(node(renderer, 'upvoted').props.children).toBe('true');
  expect(node(renderer, 'error').props.children).toBe('Your upvote could not be removed. Please try again.');
});

// Tests what is sent to the server when a rating is submitted while the
// server is available: the rating with the anonymous choice, but not the
// author, which the server takes from the login token.
import { Pressable } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { AppProvider, useAppData } from '@/context/app-context';
import { submitRating } from '@/services/campus-api';

// Log-in needs no server: any @calvin.edu email logs in as user 1.
jest.mock('@/services/auth-api', () => jest.requireActual('./support/fake-auth-api'));

jest.mock('@/services/campus-api', () => ({
  ...jest.requireActual('@/services/campus-api'),
  fetchFavorites: jest.fn(() => Promise.resolve([])),
  fetchMyRatingVotes: jest.fn(() => Promise.resolve([])),
  submitRating: jest.fn(),
}));

const mockSubmit = submitRating as jest.MockedFunction<typeof submitRating>;

function Probe() {
  const data = useAppData();
  return (
    <>
      <Pressable testID="log-in" onPress={() => data.logIn('emma.k@calvin.edu', 'password123')} />
      <Pressable
        testID="rate"
        onPress={() =>
          data.addRating({ spaceId: 3, numStars: 4, crowdRating: 40, perceivedNoise: 'lowBuzz', isAnonymous: true })
        }
      />
    </>
  );
}

it('sends the anonymous choice, but not the author', async () => {
  mockSubmit.mockResolvedValue({} as never);

  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <AppProvider serverAvailable>
        <Probe />
      </AppProvider>,
    );
  });
  await act(async () => {
    await renderer.root.findByProps({ testID: 'log-in' }).props.onPress();
  });
  act(() => renderer.root.findByProps({ testID: 'rate' }).props.onPress());

  expect(mockSubmit).toHaveBeenCalledTimes(1);
  expect(mockSubmit.mock.calls[0][0]).toEqual({
    spaceId: 3,
    numStars: 4,
    crowdRating: 40,
    perceivedNoise: 'lowBuzz',
    description: '',
    isAnonymous: true,
  });

  // The server is "up", so the app refreshes ratings on a timer; unmount so
  // that timer stops and Jest can exit.
  act(() => renderer.unmount());
});

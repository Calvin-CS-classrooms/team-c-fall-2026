// Tests the green check confirmation after submitting a rating or suggestion.
import { Pressable, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { SUCCESS_TOAST_MS, SuccessToast } from '@/components/success-toast';
import { AppProvider, useAppData } from '@/context/app-context';
import type { NewRatingInput } from '@/types';

// Log-in needs no server: any @calvin.edu email logs in as user 1.
jest.mock('@/services/auth-api', () => jest.requireActual('./support/fake-auth-api'));

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

const rating: NewRatingInput = { spaceId: 1, numStars: 4, crowdRating: 50, perceivedNoise: 'social', description: '' };

function Probe() {
  const data = useAppData();
  return (
    <>
      <Text testID="notice">{data.successNotice?.message ?? 'none'}</Text>
      <Text testID="suggestion-location">{String(data.suggestions[0]?.locationId)}</Text>
      <Pressable testID="log-in" onPress={() => data.logIn('student@calvin.edu', 'password123')} />
      <Pressable testID="rate" onPress={() => data.addRating(rating)} />
      <Pressable
        testID="suggest"
        onPress={() =>
          data.submitSuggestion({ locationId: 2, name: 'Quiet Nook', description: '', usage: '', amenities: [] })
        }
      />
      <Pressable testID="clear" onPress={data.clearSuccessNotice} />
    </>
  );
}

function renderProbe() {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <AppProvider>
        <Probe />
      </AppProvider>,
    );
  });
  const text = (id: string) => String(renderer.root.findByProps({ testID: id }).props.children);
  const press = async (id: string) => {
    await act(async () => {
      await renderer.root.findByProps({ testID: id }).props.onPress();
    });
  };
  return { text, press };
}

describe('success notices', () => {
  it('says "Rating received" after a rating is submitted', async () => {
    const { text, press } = renderProbe();
    await press('log-in');
    expect(text('notice')).toBe('none');

    await press('rate');

    expect(text('notice')).toBe('Rating received');
  });

  it('says "Suggestion received" and keeps the chosen building', async () => {
    const { text, press } = renderProbe();
    await press('log-in');

    await press('suggest');

    expect(text('notice')).toBe('Suggestion received');
    expect(text('suggestion-location')).toBe('2');
  });

  it('shows nothing when a signed-out student tries to rate', async () => {
    const { text, press } = renderProbe();

    await press('rate');

    expect(text('notice')).toBe('none');
  });

  it('can be dismissed', async () => {
    const { text, press } = renderProbe();
    await press('log-in');
    await press('rate');

    await press('clear');

    expect(text('notice')).toBe('none');
  });
});

describe('SuccessToast', () => {
  afterEach(() => jest.useRealTimers());

  async function renderToast() {
    const onDismiss = jest.fn();
    let renderer!: ReactTestRenderer;
    // Async act lets the icon font finish loading before the test ends.
    await act(async () => {
      renderer = create(
        <SafeAreaProvider initialMetrics={SAFE_AREA}>
          <SuccessToast notice={{ id: 1, message: 'Rating received' }} onDismiss={onDismiss} />
        </SafeAreaProvider>,
      );
    });
    const toast = () =>
      renderer.root.find((node) => node.props.accessibilityRole === 'alert' && typeof node.props.onPress === 'function');
    return { renderer, onDismiss, toast };
  }

  it('shows the message with a check and announces it', async () => {
    const { renderer, toast } = await renderToast();

    expect(toast().props.accessibilityLabel).toBe('Rating received');
    expect(toast().props.accessibilityLiveRegion).toBe('polite');
    expect(renderer.root.findAll((node) => node.props.name === 'checkmark').length).toBeGreaterThan(0);

    act(() => renderer.unmount());
  });

  it('hides itself after a few seconds', async () => {
    jest.useFakeTimers();
    const { renderer, onDismiss } = await renderToast();

    act(() => jest.advanceTimersByTime(SUCCESS_TOAST_MS - 1));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    act(() => renderer.unmount());
  });

  it('hides when tapped', async () => {
    const { renderer, onDismiss, toast } = await renderToast();

    act(() => toast().props.onPress());

    expect(onDismiss).toHaveBeenCalledTimes(1);
    act(() => renderer.unmount());
  });
});

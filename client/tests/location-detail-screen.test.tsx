// Renders the building detail page for Hekman Library (location 1) and checks
// the layout: the building photo appears once as a header, the space cards have
// no images of their own, and each card lists what the space offers.
import { Image } from 'expo-image';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { LandmarkCard } from '@/components/landmark-card';
import { AppProvider } from '@/context/app-context';
import { getLocationById } from '@/data/locations';
import { LocationDetailScreen } from '@/screens/location-detail-screen';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: '1' }),
  useRouter: () => ({ back: jest.fn(), canGoBack: () => true, replace: jest.fn(), push: mockPush }),
}));

// Fixed phone-sized metrics so safe-area hooks work outside a real device.
const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

// Unmount after each test: the building page keeps a one-minute clock for its
// open/closed status, and a screen left mounted keeps Jest from exiting.
const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach((renderer) => renderer.unmount()));
});

function renderScreen() {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <SafeAreaProvider initialMetrics={SAFE_AREA}>
        <AppProvider>
          <LocationDetailScreen />
        </AppProvider>
      </SafeAreaProvider>,
    );
  });
  mounted.push(renderer);
  return renderer;
}

// All rendered text, joined, for simple "is this on screen" checks.
function screenText(renderer: ReactTestRenderer): string {
  return renderer.root
    .findAll((node) => typeof node.props.children === 'string' || typeof node.props.children === 'number')
    .map((node) => String(node.props.children))
    .join('\n');
}

describe('LocationDetailScreen', () => {
  it('shows the building photo exactly once, as the header', () => {
    const view = renderScreen();
    // The app header also renders the Calvin logo, so look for the building photo specifically.
    const photos = view.root
      .findAllByType(Image)
      .filter((image) => String(image.props.accessibilityLabel).startsWith('Photo of'));

    expect(photos).toHaveLength(1);
    expect(photos[0].props.source).toBe(getLocationById(1)?.image);
    expect(photos[0].props.accessibilityLabel).toBe('Photo of Hekman Library');
  });

  it('renders the space cards without images', () => {
    const cards = renderScreen().root.findAllByType(LandmarkCard);

    expect(cards).toHaveLength(5);
    for (const card of cards) {
      expect(card.findAllByType(Image)).toHaveLength(0);
    }
  });

  it('lists all five Hekman levels', () => {
    const text = screenText(renderScreen());

    for (const level of ['Basement', 'Student Commons', '3rd Floor', '4th Floor', '5th Floor']) {
      expect(text).toContain(`Hekman Library ${level}`);
    }
  });

  it("keeps each space's amenities under More about this place", () => {
    const view = renderScreen();
    expect(screenText(view)).not.toContain("What's here");

    for (const level of ['3rd Floor', '4th Floor']) {
      const toggle = view.root.findAll(
        (node) =>
          node.props.accessibilityLabel === `View details for Hekman Library ${level}` &&
          typeof node.props.onPress === 'function',
      )[0];
      act(() => toggle.props.onPress());
    }
    const text = screenText(view);

    expect(text).toContain("What's here");
    expect(text).toContain('Reservable Individual Study Rooms');
    expect(text).toContain('Fireplace');
    expect(text).toContain('Open Social Area');
    expect(text).toContain('H. Henry Meeter Center');
    expect(text).not.toContain('Wi-Fi');
  });

  it("shows whether the building is open and Calvin's hours for the week", () => {
    // Monday, Dec 7, 2026 at 10 AM.
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 10, 0) });
    try {
      const view = renderScreen();
      const card = view.root.findByProps({ testID: 'building-hours' });
      const text = card
        .findAll((node) => typeof node.props.children === 'string')
        .map((node) => node.props.children)
        .join('|');

      expect(text).toContain('Open · closes 10:00 PM');
      expect(text).toContain('Mon|8:00 AM – 10:00 PM');
      expect(text).toContain('Sun|Closed');
    } finally {
      jest.useRealTimers();
    }
  });

  it("shows the building's overall rating from all of its spaces' ratings", () => {
    const view = renderScreen();
    const summary = view.root.findByProps({ testID: 'building-rating' });
    const text = summary
      .findAll((node) => typeof node.props.children === 'string')
      .map((node) => node.props.children)
      .join(' ');

    // The bundled data has one 5-star rating in Hekman (on the 4th floor).
    expect(text).toContain('from 1 rating');
  });

  it("shows each space's rating and opens its reviews page", () => {
    mockPush.mockClear();
    const view = renderScreen();
    const reviewsButton = view.root.find(
      (node) =>
        node.props.accessibilityLabel === 'See reviews for Hekman Library 4th Floor' &&
        typeof node.props.onPress === 'function',
    );

    act(() => reviewsButton.props.onPress());

    expect(mockPush).toHaveBeenCalledWith('/space/4');
    expect(screenText(view)).toContain('No reviews yet');
  });

  it('opens Your Ratings with the chosen space when Rate this space is pressed', () => {
    mockPush.mockClear();
    const view = renderScreen();
    const rateButton = view.root.find(
      (node) =>
        node.props.accessibilityLabel === 'Rate Hekman Library 3rd Floor' && typeof node.props.onPress === 'function',
    );

    act(() => rateButton.props.onPress());

    expect(mockPush).toHaveBeenCalledWith({ pathname: '/ratings', params: { spaceId: '3' } });
  });
});

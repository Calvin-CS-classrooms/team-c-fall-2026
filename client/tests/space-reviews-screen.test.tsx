// Renders a space's reviews page (Hekman Library 4th Floor, space 4, in the
// bundled data) and the live feed's rating pop-up.
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { RatingDetailSheet } from '@/components/rating-detail-sheet';
import { ReviewCard } from '@/components/review-card';
import { AppProvider } from '@/context/app-context';
import { SpaceReviewsScreen } from '@/screens/space-reviews-screen';
import type { Rating } from '@/types';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: '4' }),
  useRouter: () => ({ back: jest.fn(), canGoBack: () => true, replace: jest.fn(), push: mockPush }),
}));

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function render(element: React.ReactElement) {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <SafeAreaProvider initialMetrics={SAFE_AREA}>
        <AppProvider>{element}</AppProvider>
      </SafeAreaProvider>,
    );
  });
  return renderer;
}

function screenText(renderer: ReactTestRenderer): string {
  return renderer.root
    .findAll((node) => typeof node.props.children === 'string' || typeof node.props.children === 'number')
    .map((node) => String(node.props.children))
    .join('\n');
}

describe('SpaceReviewsScreen', () => {

  it("shows the space, its building, its overall rating and its reviews", () => {
    const view = render(<SpaceReviewsScreen />);
    const text = screenText(view);

    expect(text).toContain('Hekman Library 4th Floor');
    expect(text).toContain('Hekman Library');
    expect(text).toContain('5.0 from 1 rating');
    expect(view.root.findAllByType(ReviewCard)).toHaveLength(1);
  });

  it('opens Your Ratings for this space', () => {
    mockPush.mockClear();
    const view = render(<SpaceReviewsScreen />);
    const rate = view.root.find(
      (node) => node.props.accessibilityLabel === 'Rate Hekman Library 4th Floor' && typeof node.props.onPress === 'function',
    );

    act(() => rate.props.onPress());

    expect(mockPush).toHaveBeenCalledWith({ pathname: '/ratings', params: { spaceId: '4' } });
  });

});

describe('RatingDetailSheet', () => {

  const rating: Rating = {
    id: 7,
    userId: 2,
    spaceId: 4,
    createdAt: '2026-12-05T12:00:00Z',
    numStars: 3,
    crowdRating: 70,
    perceivedNoise: 'social',
    description: 'Busy before finals',
    numUpvotes: 0,
  };

  it('shows the whole rating and links to all reviews of the space', () => {
    const onSeeAll = jest.fn();
    const view = render(
      <RatingDetailSheet
        rating={rating}
        placeName="Hekman Library 4th Floor · Hekman Library"
        author="Noah D."
        minutesAgo={5}
        onClose={jest.fn()}
        onSeeAllReviews={onSeeAll}
      />,
    );
    const text = screenText(view);

    expect(text).toContain('Hekman Library 4th Floor · Hekman Library');
    expect(text).toContain('Noah D.');
    expect(text).toContain('Busy before finals');
    expect(text).toContain('5 min ago');

    const link = view.root.find(
      (node) =>
        node.props.accessibilityLabel === 'See all reviews for Hekman Library 4th Floor · Hekman Library' &&
        typeof node.props.onPress === 'function',
    );
    act(() => link.props.onPress());
    expect(onSeeAll).toHaveBeenCalled();
  });

  it('is hidden when no rating is open', () => {
    const view = render(
      <RatingDetailSheet rating={null} placeName="" author="" minutesAgo={0} onClose={jest.fn()} onSeeAllReviews={jest.fn()} />,
    );

    expect(view.root.findAllByType(ReviewCard)).toHaveLength(0);
  });

});

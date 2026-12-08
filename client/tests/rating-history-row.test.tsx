// Tests editing your own rating from Your Rating History: Edit opens the
// rating form filled in with the rating, and Save sends only what changed.
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { RatingHistoryRow } from '@/components/rating-history-row';
import { AppProvider } from '@/context/app-context';
import type { Rating } from '@/types';

const rating: Rating = {
  id: 7,
  userId: 1,
  spaceId: 3,
  createdAt: new Date().toISOString(),
  numStars: 4,
  crowdRating: 40,
  perceivedNoise: 'lowBuzz',
  description: 'Fireplace was nice.',
  numUpvotes: 0,
  isAnonymous: false,
  title: 'Cozy corner',
};

const SAFE_AREA = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

const EDIT = 'Edit rating for Hekman Library 3rd Floor';

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach((renderer) => renderer.unmount()));
});

function render(props: Partial<Parameters<typeof RatingHistoryRow>[0]> = {}) {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <SafeAreaProvider initialMetrics={SAFE_AREA}>
        <AppProvider>
          <RatingHistoryRow rating={rating} name="Hekman Library 3rd Floor" onMarkHelpful={jest.fn()} {...props} />
        </AppProvider>
      </SafeAreaProvider>,
    );
  });
  mounted.push(renderer);
  return renderer;
}

function pressable(renderer: ReactTestRenderer, label: string) {
  return renderer.root.findAll(
    (node) => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
  )[0];
}

function press(renderer: ReactTestRenderer, label: string) {
  act(() => pressable(renderer, label).props.onPress());
}

function text(renderer: ReactTestRenderer) {
  return renderer.root
    .findAll((node) => typeof node.props.children === 'string')
    .map((node) => node.props.children as string)
    .join('\n');
}

describe('RatingHistoryRow editing', () => {
  it('has an Edit button on your own ratings', () => {
    expect(pressable(render({ onEdit: jest.fn() }), EDIT)).toBeDefined();
  });

  it('has no Edit button when the rating cannot be edited', () => {
    expect(pressable(render(), EDIT)).toBeUndefined();
  });

  it('opens the rating form filled in with the rating, with the space fixed', () => {
    const renderer = render({ onEdit: jest.fn() });

    expect(pressable(renderer, 'Save rating')).toBeUndefined();
    press(renderer, EDIT);

    expect(text(renderer)).toContain('Edit Rating');
    expect(renderer.root.findByProps({ accessibilityLabel: 'Rating title' }).props.value).toBe('Cozy corner');
    expect(text(renderer)).toContain('To rate another space, delete this rating and rate again.');
    expect(pressable(renderer, 'Building: Hekman Library')).toBeUndefined();
  });

  it('saves only the fields that changed', () => {
    const onEdit = jest.fn();
    const renderer = render({ onEdit });

    press(renderer, EDIT);
    press(renderer, 'Loud');
    press(renderer, 'Post anonymously');
    press(renderer, 'Submit rating');

    expect(onEdit).toHaveBeenCalledWith({ perceivedNoise: 'loud', isAnonymous: true });
    expect(text(renderer)).not.toContain('Edit Rating');
  });

  it("doesn't save when nothing changed", () => {
    const onEdit = jest.fn();
    const renderer = render({ onEdit });

    press(renderer, EDIT);
    press(renderer, 'Submit rating');

    expect(onEdit).not.toHaveBeenCalled();
  });

  it('shows whether the name is shown, and Edited once edited', () => {
    expect(text(render({ onEdit: jest.fn() }))).toContain('Your name is shown');
    const edited = text(render({ rating: { ...rating, isAnonymous: true, editedAt: rating.createdAt }, onEdit: jest.fn() }));
    expect(edited).toContain('Posted anonymously');
    expect(edited).toContain('· Edited');
  });
});

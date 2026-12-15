// Tests the Delete button in the rating pop-up: testers had trouble finding
// where to delete a rating, so your own ratings can be deleted right there.
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { RatingDetailSheet } from '@/components/rating-detail-sheet';
import type { Rating } from '@/types';

jest.mock('@/services/campus-api', () => ({ fetchComments: jest.fn(() => Promise.resolve([])) }));

const rating: Rating = {
  id: 7,
  userId: 1,
  spaceId: 3,
  createdAt: new Date().toISOString(),
  numStars: 4,
  crowdRating: 40,
  perceivedNoise: 'lowBuzz',
  description: 'Quiet tonight.',
  numUpvotes: 0,
  isAnonymous: false,
};

const SAFE_AREA = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

async function render(onDelete?: () => void) {
  let renderer!: ReactTestRenderer;
  await act(async () => {
    renderer = create(
      <SafeAreaProvider initialMetrics={SAFE_AREA}>
        <RatingDetailSheet
          rating={rating}
          placeName="Hekman Library 3rd Floor · Hekman Library"
          author="You"
          minutesAgo={5}
          onClose={jest.fn()}
          onDelete={onDelete}
        />
      </SafeAreaProvider>,
    );
  });
  return renderer;
}

const deleteButtons = (renderer: ReactTestRenderer) =>
  renderer.root.findAll(
    (node) => node.props.accessibilityLabel === 'Delete your rating' && typeof node.props.onPress === 'function',
  );

describe('RatingDetailSheet delete', () => {
  it('offers Delete on your own rating', async () => {
    const onDelete = jest.fn();
    const renderer = await render(onDelete);

    act(() => deleteButtons(renderer)[0].props.onPress());

    expect(onDelete).toHaveBeenCalled();
    act(() => renderer.unmount());
  });

  it("hides Delete on other students' ratings", async () => {
    const renderer = await render();
    expect(deleteButtons(renderer)).toHaveLength(0);
    act(() => renderer.unmount());
  });
});

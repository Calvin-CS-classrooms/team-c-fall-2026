// Tests the menu the + tab opens: rate a space, or suggest a new one.
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { AddActionSheet } from '@/components/add-action-sheet';

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

async function render() {
  const handlers = { onClose: jest.fn(), onRate: jest.fn(), onSuggest: jest.fn() };
  let renderer!: ReactTestRenderer;
  // Async act lets the icon font finish loading before the test ends.
  await act(async () => {
    renderer = create(
      <SafeAreaProvider initialMetrics={SAFE_AREA}>
        <AddActionSheet visible {...handlers} />
      </SafeAreaProvider>,
    );
  });
  return { renderer, ...handlers };
}

function findByLabel(renderer: ReactTestRenderer, label: string) {
  return renderer.root.find(
    (candidate) => candidate.props.accessibilityLabel === label && typeof candidate.props.onPress === 'function',
  );
}

describe('AddActionSheet', () => {
  it('offers both rating a space and suggesting a new one', async () => {
    const { renderer, onRate, onSuggest } = await render();

    act(() => findByLabel(renderer, 'Rate a space').props.onPress());
    expect(onRate).toHaveBeenCalledTimes(1);

    act(() => findByLabel(renderer, 'Suggest a new space').props.onPress());
    expect(onSuggest).toHaveBeenCalledTimes(1);

    act(() => renderer.unmount());
  });

  it('explains each choice for screen readers', async () => {
    const { renderer } = await render();

    expect(findByLabel(renderer, 'Rate a space').props.accessibilityHint).toMatch(/busy, loud/);
    expect(findByLabel(renderer, 'Suggest a new space').props.accessibilityHint).toMatch(/Suggest it/);

    act(() => renderer.unmount());
  });
});

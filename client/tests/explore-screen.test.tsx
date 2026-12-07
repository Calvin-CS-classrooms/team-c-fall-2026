// Renders the Explore tab with the bundled data: the space list, search,
// filters and opening a space or building.
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { ActionButton } from '@/components/action-button';
import { ExploreSpaceRow } from '@/components/explore-space-row';
import { SearchBar } from '@/components/search-bar';
import { AppProvider } from '@/context/app-context';
import { ExploreScreen } from '@/screens/explore-screen';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), canGoBack: () => true, replace: jest.fn(), push: mockPush }),
}));

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function render() {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <SafeAreaProvider initialMetrics={SAFE_AREA}>
        <AppProvider>
          <ExploreScreen />
        </AppProvider>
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

function pressable(renderer: ReactTestRenderer, label: string) {
  return renderer.root.find(
    (node) => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
  );
}

describe('ExploreScreen', () => {
  beforeEach(() => mockPush.mockClear());

  it('lists spaces grouped by building instead of the old directory', () => {
    const view = render();
    const text = screenText(view);

    expect(view.root.findAllByType(ExploreSpaceRow).length).toBeGreaterThan(0);
    expect(text).toContain('Hekman Library');
    expect(text).not.toContain('Landmark Directory');
    expect(text).not.toContain('Recent Ratings');
    act(() => view.unmount());
  });

  it('narrows the list as the student searches, and shows a way out when nothing matches', () => {
    const view = render();
    const all = view.root.findAllByType(ExploreSpaceRow).length;

    act(() => view.root.findByType(SearchBar).props.onChangeText('hekman'));
    const hekman = view.root.findAllByType(ExploreSpaceRow);
    expect(hekman.length).toBeGreaterThan(0);
    expect(hekman.length).toBeLessThan(all);

    act(() => view.root.findByType(SearchBar).props.onChangeText('zzz no such place'));
    expect(view.root.findAllByType(ExploreSpaceRow)).toHaveLength(0);
    expect(screenText(view)).toContain('No spaces match');

    act(() => view.root.findByType(ActionButton).props.onPress());
    expect(view.root.findAllByType(ExploreSpaceRow)).toHaveLength(all);
    act(() => view.unmount());
  });

  it("opens a space's reviews and a building's page", () => {
    const view = render();
    const [first] = view.root.findAllByType(ExploreSpaceRow);

    act(() => first.props.onPress());
    expect(mockPush).toHaveBeenCalledWith(`/space/${first.props.space.id}`);

    act(() => pressable(view, 'Open Hekman Library').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith(expect.stringMatching(/^\/location\/\d+$/));
    act(() => view.unmount());
  });
});

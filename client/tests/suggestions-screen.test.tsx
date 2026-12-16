// Tests that the Suggest a Space form asks which building the space is in,
// and that students can delete their own suggestions.
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { AppProvider, useAppData } from '@/context/app-context';
import { SuggestionsScreen } from '@/screens/suggestions-screen';

// Log-in needs no server: any @calvin.edu email logs in as user 1.
jest.mock('@/services/auth-api', () => jest.requireActual('./support/fake-auth-api'));

const mockRouter = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: jest.fn(() => true) };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

// Say yes to every "Are you sure?" prompt.
jest.mock('@/utils/confirm', () => ({ confirmAction: ({ onConfirm }: { onConfirm: () => void }) => onConfirm() }));

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

// Logs in on mount, and exposes the newest suggestion's building for the test.
let newestSuggestion: { name: string; locationId: number } | undefined;
let allSuggestions: { name: string; userId: number }[] = [];
let myId: number | undefined;
const suggestionsByMe = () => allSuggestions.filter((suggestion) => suggestion.userId === myId);
function LoggedIn({ children }: { children: React.ReactNode }) {
  const { account, logIn, suggestions } = useAppData();
  useEffect(() => {
    void logIn('student@calvin.edu', 'password123');
  }, [logIn]);
  newestSuggestion = suggestions[0];
  allSuggestions = suggestions;
  myId = account?.id;
  return account ? children : null;
}

async function render() {
  let renderer!: ReactTestRenderer;
  // Async act lets the login and the icon font finish before the test continues.
  await act(async () => {
    renderer = create(
      <SafeAreaProvider initialMetrics={SAFE_AREA}>
        <AppProvider>
          <LoggedIn>
            <SuggestionsScreen />
          </LoggedIn>
        </AppProvider>
      </SafeAreaProvider>,
    );
  });
  return renderer;
}

function text(renderer: ReactTestRenderer) {
  return renderer.root
    .findAll((node) => typeof node.props.children === 'string')
    .map((node) => node.props.children as string)
    .join('\n');
}

function pressText(renderer: ReactTestRenderer, label: string) {
  const button = renderer.root.find(
    (node) =>
      typeof node.props.onPress === 'function' &&
      node.findAll((child) => child.props.children === label).length > 0 &&
      node.findAll((child) => typeof child.props.onPress === 'function' && child !== node).length === 0,
  );
  act(() => button.props.onPress());
}

function typeInto(renderer: ReactTestRenderer, placeholder: string, value: string) {
  const input = renderer.root.find((node) => node.props.placeholder === placeholder && node.props.onChangeText);
  act(() => input.props.onChangeText(value));
}

describe('SuggestionsScreen', () => {
  it('asks for the building before submitting', async () => {
    const renderer = await render();
    const before = newestSuggestion;
    typeInto(renderer, 'e.g. Science Building Atrium', 'Quiet Nook');

    pressText(renderer, 'Submit Suggestion');

    expect(text(renderer)).toContain('Please choose the building the space is in.');
    expect(newestSuggestion).toBe(before);
    act(() => renderer.unmount());
  });

  it('saves the suggestion under the chosen building', async () => {
    const renderer = await render();
    typeInto(renderer, 'e.g. Science Building Atrium', 'Quiet Nook');

    pressText(renderer, 'Commons Dining Hall');
    pressText(renderer, 'Submit Suggestion');

    expect(newestSuggestion).toEqual(expect.objectContaining({ name: 'Quiet Nook', locationId: 2 }));
    act(() => renderer.unmount());
  });

  it('lets you delete your own suggestion, and only yours', async () => {
    const renderer = await render();
    const deleteButtons = () =>
      renderer.root.findAll(
        (node) => typeof node.props.onPress === 'function' && node.props.accessibilityLabel?.startsWith?.('Delete your suggestion'),
      );
    // One button per suggestion (each button is several nested nodes).
    const deleteLabels = () => [...new Set(deleteButtons().map((node) => node.props.accessibilityLabel as string))];
    const ownBefore = suggestionsByMe().length;
    expect(deleteLabels()).toHaveLength(ownBefore);

    typeInto(renderer, 'e.g. Science Building Atrium', 'Quiet Nook');
    pressText(renderer, 'Commons Dining Hall');
    pressText(renderer, 'Submit Suggestion');

    expect(deleteLabels()).toContain('Delete your suggestion Quiet Nook');
    expect(deleteLabels()).toHaveLength(ownBefore + 1);
    const button = deleteButtons().find((node) => node.props.accessibilityLabel === 'Delete your suggestion Quiet Nook')!;
    act(() => button.props.onPress());

    expect(deleteLabels()).not.toContain('Delete your suggestion Quiet Nook');
    expect(allSuggestions.map((suggestion) => suggestion.name)).not.toContain('Quiet Nook');
    act(() => renderer.unmount());
  });
});

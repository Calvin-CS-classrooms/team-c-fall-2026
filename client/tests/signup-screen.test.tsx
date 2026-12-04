// Tests the Create account screen (form, then the emailed-code step) with the
// API calls, app context and router mocked.
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { ApiError } from '@/services/api-client';
import { createAccount, resendCode, verifyAccount } from '@/services/auth-api';
import { SignUpScreen } from '@/screens/signup-screen';

jest.mock('@/services/auth-api', () => ({ createAccount: jest.fn(), verifyAccount: jest.fn(), resendCode: jest.fn() }));

const mockStartSession = jest.fn();
jest.mock('@/context/app-context', () => ({ useAppData: () => ({ startSession: mockStartSession }) }));

const mockRouter = { back: jest.fn(), canGoBack: jest.fn(() => true), replace: jest.fn(), push: jest.fn() };
let mockParams: { email?: string } = {};
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => mockParams }));

const mockCreateAccount = createAccount as jest.MockedFunction<typeof createAccount>;
const mockVerify = verifyAccount as jest.MockedFunction<typeof verifyAccount>;
const mockResend = resendCode as jest.MockedFunction<typeof resendCode>;
const SENT = { email: 'jane.doe@calvin.edu', message: 'We sent a code to jane.doe@calvin.edu.' };

const SAFE_AREA = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

function render() {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <SafeAreaProvider initialMetrics={SAFE_AREA}>
        <SignUpScreen />
      </SafeAreaProvider>,
    );
  });
  return renderer;
}

function type(renderer: ReactTestRenderer, testID: string, value: string) {
  act(() => renderer.root.findByProps({ testID }).props.onChangeText(value));
}

function fillValidForm(renderer: ReactTestRenderer) {
  type(renderer, 'signup-first-name', 'Jane');
  type(renderer, 'signup-last-name', 'Doe');
  // Only the username: @calvin.edu is shown after the field and added on submit.
  type(renderer, 'signup-email', 'Jane.Doe');
  type(renderer, 'signup-password', 'correct horse');
  type(renderer, 'signup-confirm-password', 'correct horse');
}

async function press(renderer: ReactTestRenderer, label: string) {
  const button = renderer.root.find(
    (node) =>
      typeof node.props.onPress === 'function' &&
      node.findAll((child) => child.props.children === label).length > 0,
  );
  await act(async () => {
    await button.props.onPress();
  });
}

function screenText(renderer: ReactTestRenderer) {
  return renderer.root
    .findAll((node) => typeof node.props.children === 'string')
    .map((node) => node.props.children as string)
    .join('\n');
}

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});

describe('SignUpScreen', () => {
  it('shows what to fix and does not contact the server when the form is incomplete', async () => {
    const renderer = render();

    await press(renderer, 'Create Account');

    const text = screenText(renderer);
    expect(text).toMatch(/enter your first name/i);
    expect(text).toContain('Please use your @calvin.edu email.');
    expect(text).toMatch(/at least 8/);
    expect(mockCreateAccount).not.toHaveBeenCalled();
  });

  it('creates the account and asks for the code from the email', async () => {
    mockCreateAccount.mockResolvedValue(SENT);
    const renderer = render();
    fillValidForm(renderer);

    await press(renderer, 'Create Account');

    expect(mockCreateAccount).toHaveBeenCalledWith({
      firstName: 'Jane',
      lastName: 'Doe',
      email: 'jane.doe@calvin.edu',
      password: 'correct horse',
    });
    const text = screenText(renderer);
    expect(text).toMatch(/check your email/i);
    expect(text).toContain('jane.doe@calvin.edu');
    expect(renderer.root.findAllByProps({ testID: 'signup-code' }).length).toBeGreaterThan(0);
  });

  it('confirms the code and logs the student in', async () => {
    const result = { user: { id: 5 }, session: { accessToken: 'a', refreshToken: 'r', expiresAt: 0 } };
    mockCreateAccount.mockResolvedValue(SENT);
    mockVerify.mockResolvedValue(result as never);
    const renderer = render();
    fillValidForm(renderer);
    await press(renderer, 'Create Account');

    // Only digits are kept.
    type(renderer, 'signup-code', '12 34-56');
    expect(renderer.root.findByProps({ testID: 'signup-code' }).props.value).toBe('123456');
    await press(renderer, 'Confirm');

    expect(mockVerify).toHaveBeenCalledWith('jane.doe@calvin.edu', '123456');
    expect(mockStartSession).toHaveBeenCalledWith(result);
  });

  it('asks for the whole code before checking it', async () => {
    mockCreateAccount.mockResolvedValue(SENT);
    const renderer = render();
    fillValidForm(renderer);
    await press(renderer, 'Create Account');

    type(renderer, 'signup-code', '123');
    await press(renderer, 'Confirm');

    expect(screenText(renderer)).toMatch(/6-digit code/);
    expect(mockVerify).not.toHaveBeenCalled();
  });

  it("shows the server's message for a wrong code", async () => {
    mockCreateAccount.mockResolvedValue(SENT);
    mockVerify.mockRejectedValue(new ApiError(400, 'That code is wrong or has expired.', 'code'));
    const renderer = render();
    fillValidForm(renderer);
    await press(renderer, 'Create Account');

    type(renderer, 'signup-code', '000000');
    await press(renderer, 'Confirm');

    expect(screenText(renderer)).toContain('That code is wrong or has expired.');
    expect(mockStartSession).not.toHaveBeenCalled();
  });

  it('sends a new code', async () => {
    mockCreateAccount.mockResolvedValue(SENT);
    mockResend.mockResolvedValue({ email: 'jane.doe@calvin.edu', message: 'We sent a new code.' });
    const renderer = render();
    fillValidForm(renderer);
    await press(renderer, 'Create Account');

    await press(renderer, 'Send a new code');

    expect(mockResend).toHaveBeenCalledWith('jane.doe@calvin.edu');
    expect(screenText(renderer)).toContain('We sent a new code.');
  });

  it('starts at the code step when opened from Log In with an email', () => {
    mockParams = { email: 'jane.doe@calvin.edu' };
    const renderer = render();

    expect(screenText(renderer)).toMatch(/check your email/i);
    expect(renderer.root.findAllByProps({ testID: 'signup-code' }).length).toBeGreaterThan(0);
  });

  it('goes back to the form to use a different email', async () => {
    mockCreateAccount.mockResolvedValue(SENT);
    const renderer = render();
    fillValidForm(renderer);
    await press(renderer, 'Create Account');

    await press(renderer, 'Use a different email');

    expect(screenText(renderer)).toMatch(/create your account/i);
  });

  it("shows the server's message next to the right field", async () => {
    mockCreateAccount.mockRejectedValue(new ApiError(409, 'An account with this email already exists.', 'email'));
    const renderer = render();
    fillValidForm(renderer);

    await press(renderer, 'Create Account');

    expect(screenText(renderer)).toContain('An account with this email already exists.');
    expect(screenText(renderer)).not.toMatch(/check your email/i);
  });

  it('shows a general error when the server cannot be reached', async () => {
    mockCreateAccount.mockRejectedValue(new ApiError(0, "Can't reach the server."));
    const renderer = render();
    fillValidForm(renderer);

    await press(renderer, 'Create Account');

    expect(screenText(renderer)).toContain("Can't reach the server.");
  });

  it('goes back to Log In from the link and after signing up', async () => {
    mockCreateAccount.mockResolvedValue(SENT);
    const renderer = render();

    await press(renderer, 'Already have an account? Log in');
    expect(mockRouter.replace).toHaveBeenCalledWith('/login');

    fillValidForm(renderer);
    await press(renderer, 'Create Account');
    await press(renderer, 'Back to Log In');
    expect(mockRouter.replace).toHaveBeenCalledTimes(2);
  });
});

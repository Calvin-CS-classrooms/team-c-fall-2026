// Tests typing only the Calvin username, with @calvin.edu shown after the field.
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { CalvinEmailInput, USERNAME_HINT } from '@/components/calvin-email-input';
import { CALVIN_DOMAIN, toCalvinEmail, usernameFromInput } from '@/utils/calvin-email';
import { isCalvinEmail } from '@/utils/verification';

describe('toCalvinEmail', () => {
  it('adds @calvin.edu to a username', () => {
    expect(toCalvinEmail('jd123')).toBe('jd123@calvin.edu');
  });

  it('trims and lower-cases', () => {
    expect(toCalvinEmail('  Jane.Doe ')).toBe('jane.doe@calvin.edu');
  });

  it('keeps another domain as typed, so validation rejects it', () => {
    expect(toCalvinEmail('jane@gmail.com')).toBe('jane@gmail.com');
    expect(isCalvinEmail(toCalvinEmail('jane@gmail.com'))).toBe(false);
  });

  it('returns an empty string for an empty field, so it fails validation', () => {
    expect(toCalvinEmail('   ')).toBe('');
    expect(isCalvinEmail(toCalvinEmail('   '))).toBe(false);
  });

  it('makes a valid Calvin email from a username', () => {
    expect(isCalvinEmail(toCalvinEmail('jd123'))).toBe(true);
  });
});

describe('usernameFromInput', () => {
  it('keeps a typed username as it is', () => {
    expect(usernameFromInput('jd123')).toBe('jd123');
  });

  it('drops @calvin.edu when a whole address is typed or pasted', () => {
    expect(usernameFromInput('jd123@calvin.edu')).toBe('jd123');
    expect(usernameFromInput(' Jane.Doe@Calvin.EDU ')).toBe('Jane.Doe');
  });

  it('keeps other domains, so the student sees what they typed', () => {
    expect(usernameFromInput('jane@gmail.com')).toBe('jane@gmail.com');
  });
});

describe('CalvinEmailInput', () => {
  function render(value = '') {
    const onChangeText = jest.fn();
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(<CalvinEmailInput value={value} onChangeText={onChangeText} />);
    });
    const input = () =>
      renderer.root.find((node) => node.props.accessibilityLabel === 'Calvin email' && node.props.onChangeText);
    return { renderer, input, onChangeText };
  }

  it('shows @calvin.edu after the field', () => {
    const { renderer } = render('jd123');

    expect(renderer.root.findAll((node) => node.props.children === CALVIN_DOMAIN).length).toBeGreaterThan(0);
  });

  it('asks only for the username', () => {
    const { input } = render();

    expect(input().props.placeholder).toBe('username, e.g. jd123');
    expect(input().props.accessibilityHint).toBe('Type the part before @calvin.edu, with its numbers');
    expect(input().props.autoCapitalize).toBe('none');
  });

  it('reminds students to include the numbers in their username', () => {
    const { renderer } = render();

    expect(renderer.root.findAll((node) => node.props.children === USERNAME_HINT).length).toBeGreaterThan(0);
  });

  it('passes on only the username when a whole address is pasted', () => {
    const { input, onChangeText } = render();

    act(() => input().props.onChangeText('jd123@calvin.edu'));

    expect(onChangeText).toHaveBeenCalledWith('jd123');
  });
});

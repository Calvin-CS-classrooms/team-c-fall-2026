// Tests the ? walkthrough on Home.
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { TUTORIAL_STEPS, TutorialSheet } from '@/components/tutorial-sheet';

async function render() {
  const onClose = jest.fn();
  let renderer!: ReactTestRenderer;
  // Async act lets the icon font finish loading before the test ends.
  await act(async () => {
    renderer = create(<TutorialSheet visible onClose={onClose} />);
  });
  return { renderer, onClose };
}

function text(renderer: ReactTestRenderer) {
  return renderer.root
    .findAll((node) => typeof node.props.children === 'string')
    .map((node) => node.props.children as string)
    .join('\n');
}

// Presses the button with this accessibility label, or with this visible text.
function pressButton(renderer: ReactTestRenderer, label: string) {
  const button = renderer.root.find(
    (node) =>
      node.props.accessibilityRole === 'button' &&
      typeof node.props.onPress === 'function' &&
      (node.props.accessibilityLabel === label || node.findAll((child) => child.props.children === label).length > 0),
  );
  act(() => button.props.onPress());
}

describe('TutorialSheet', () => {
  it('covers the things testers struggled to find', () => {
    const bodies = TUTORIAL_STEPS.map((step) => step.body).join('\n');

    expect(bodies).toContain('Live Activity Feed');
    expect(bodies).toContain('Tap +');
    expect(bodies).toContain('suggest a new space');
  });

  it('starts on the first step and walks forward and back', async () => {
    const { renderer } = await render();
    expect(text(renderer)).toContain(TUTORIAL_STEPS[0].title);
    expect(text(renderer)).toContain(`1 of ${TUTORIAL_STEPS.length}`);

    pressButton(renderer, 'Next');
    expect(text(renderer)).toContain(TUTORIAL_STEPS[1].title);

    pressButton(renderer, 'Previous tip');
    expect(text(renderer)).toContain(TUTORIAL_STEPS[0].title);

    act(() => renderer.unmount());
  });

  it('finishes with Got it, and opens on the first step next time', async () => {
    const { renderer, onClose } = await render();
    for (let step = 1; step < TUTORIAL_STEPS.length; step += 1) pressButton(renderer, 'Next');
    expect(text(renderer)).toContain(TUTORIAL_STEPS[TUTORIAL_STEPS.length - 1].title);

    pressButton(renderer, 'Got it');

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(text(renderer)).toContain(TUTORIAL_STEPS[0].title);
    act(() => renderer.unmount());
  });
});

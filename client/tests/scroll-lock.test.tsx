// Tests that holding the crowd slider pauses the page's scrolling, so the
// slider keeps the touch when the finger also moves up or down.
import { ScrollView } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { CapacitySlider } from '@/components/capacity-slider';
import { KeyboardAwareScroll } from '@/components/keyboard-aware-scroll';
import { ScrollLockProvider } from '@/components/scroll-lock';

const touch = (x: number) => ({ nativeEvent: { pageX: x, pageY: 0, locationX: x } });

function sliderIn(renderer: ReactTestRenderer) {
  return renderer.root.find((node) => node.props.accessibilityRole === 'adjustable' && node.props.onResponderGrant);
}

describe('CapacitySlider scroll lock', () => {
  function render() {
    const setLocked = jest.fn();
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(
        <ScrollLockProvider setLocked={setLocked}>
          <CapacitySlider value={50} onChange={jest.fn()} />
        </ScrollLockProvider>,
      );
    });
    return { renderer, setLocked };
  }

  it('locks scrolling when a finger touches down and unlocks when it lifts', () => {
    const { renderer, setLocked } = render();

    act(() => sliderIn(renderer).props.onResponderGrant(touch(100)));
    expect(setLocked).toHaveBeenLastCalledWith(true);

    act(() => sliderIn(renderer).props.onResponderRelease(touch(100)));
    expect(setLocked).toHaveBeenLastCalledWith(false);
  });

  it('unlocks if the system takes the touch away', () => {
    const { renderer, setLocked } = render();

    act(() => sliderIn(renderer).props.onResponderGrant(touch(100)));
    act(() => sliderIn(renderer).props.onResponderTerminate());

    expect(setLocked).toHaveBeenLastCalledWith(false);
  });

  it('works outside any scroll container', () => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(<CapacitySlider value={50} onChange={jest.fn()} />);
    });

    expect(() => act(() => sliderIn(renderer).props.onResponderGrant(touch(100)))).not.toThrow();
  });
});

describe('KeyboardAwareScroll', () => {
  it('stops scrolling while the slider inside is held', () => {
    let renderer!: ReactTestRenderer;
    act(() => {
      renderer = create(
        <KeyboardAwareScroll>
          <CapacitySlider value={50} onChange={jest.fn()} />
        </KeyboardAwareScroll>,
      );
    });
    const scrollEnabled = () => renderer.root.findByType(ScrollView).props.scrollEnabled;
    expect(scrollEnabled()).toBe(true);

    act(() => sliderIn(renderer).props.onResponderGrant(touch(100)));
    expect(scrollEnabled()).toBe(false);

    act(() => sliderIn(renderer).props.onResponderRelease(touch(100)));
    expect(scrollEnabled()).toBe(true);
  });
});

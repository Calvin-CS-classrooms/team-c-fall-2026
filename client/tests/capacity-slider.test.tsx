// Tests the crowd-rating slider's labels and screen-reader controls.
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { CapacitySlider } from '@/components/capacity-slider';

function render(value: number, onChange = jest.fn()) {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(<CapacitySlider value={value} onChange={onChange} />);
  });
  return { renderer, onChange };
}

function adjustable(renderer: ReactTestRenderer) {
  return renderer.root.find((node) => node.props.accessibilityRole === 'adjustable' && node.props.onAccessibilityAction);
}

function text(renderer: ReactTestRenderer) {
  return renderer.root
    .findAll((node) => typeof node.props.children === 'string' || Array.isArray(node.props.children))
    .map((node) => [node.props.children].flat().join(''))
    .join('\n');
}

describe('CapacitySlider', () => {
  it('shows the value with its crowd level', () => {
    expect(text(render(40).renderer)).toContain('40% · Moderate');
    expect(text(render(10).renderer)).toContain('10% · Quiet');
    expect(text(render(90).renderer)).toContain('90% · Busy');
  });

  it('is adjustable by screen readers, with its value announced', () => {
    const slider = adjustable(render(40).renderer);

    expect(slider.props.accessibilityLabel).toBe('Crowd rating');
    expect(slider.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 40, text: '40%, Moderate' });
  });

  it('also sets the aria-value props, which is what the web reads', () => {
    const slider = adjustable(render(40).renderer);

    expect(slider.props).toEqual(
      expect.objectContaining({
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': 40,
        'aria-valuetext': '40%, Moderate',
      }),
    );
  });

  it('steps up and down by 10% with screen-reader swipes', () => {
    const { renderer, onChange } = render(40);
    const slider = adjustable(renderer);

    act(() => slider.props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } }));
    expect(onChange).toHaveBeenLastCalledWith(50);

    act(() => slider.props.onAccessibilityAction({ nativeEvent: { actionName: 'decrement' } }));
    expect(onChange).toHaveBeenLastCalledWith(30);
  });

  it('does not call onChange at the ends', () => {
    const { renderer, onChange } = render(100);

    act(() => adjustable(renderer).props.onAccessibilityAction({ nativeEvent: { actionName: 'increment' } }));

    expect(onChange).not.toHaveBeenCalled();
  });

  it('lets touches on the fill and thumb reach the track, so taps land where pressed', () => {
    const { renderer } = render(60);
    const fill = renderer.root.findByProps({ testID: 'slider-fill' });
    const thumb = renderer.root.findByProps({ testID: 'slider-thumb' });

    expect(fill.props.pointerEvents).toBe('none');
    expect(thumb.props.pointerEvents).toBe('none');
  });

  describe('touches', () => {
    // A 200px bar starting at page x 0, so pageX and locationX match.
    function touchable(value: number) {
      const { renderer, onChange } = render(value);
      const slider = adjustable(renderer);
      act(() => slider.props.onLayout({ nativeEvent: { layout: { width: 200 } } }));
      const at = (x: number, y = 0) => ({ nativeEvent: { pageX: x, pageY: y, locationX: x } });
      return { slider: () => adjustable(renderer), onChange, at, renderer };
    }

    it('does nothing when a finger only touches down', () => {
      const { slider, onChange, at } = touchable(50);

      act(() => slider().props.onResponderGrant(at(160)));

      expect(onChange).not.toHaveBeenCalled();
    });

    it('jumps to a tapped spot when the finger lifts', () => {
      const { slider, onChange, at } = touchable(50);

      act(() => slider().props.onResponderGrant(at(160)));
      act(() => slider().props.onResponderRelease(at(160)));

      expect(onChange).toHaveBeenCalledWith(80);
    });

    it('moves with a sideways drag from where the value was', () => {
      const { slider, onChange, at } = touchable(50);

      act(() => slider().props.onResponderGrant(at(100)));
      act(() => slider().props.onResponderMove(at(140)));
      act(() => slider().props.onResponderRelease(at(140)));

      // +40px of 200px = +20%; the release ends the drag without jumping.
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(70);
    });

    it('keeps sliding when the finger also moves up or down', () => {
      const { slider, onChange, at } = touchable(50);

      act(() => slider().props.onResponderGrant(at(100, 0)));
      // Mostly vertical, but 20px to the right: still a drag.
      act(() => slider().props.onResponderMove(at(120, 80)));
      act(() => slider().props.onResponderMove(at(140, -60)));

      expect(onChange).toHaveBeenLastCalledWith(70);
    });

    it('does not move for a finger that only drifts up or down', () => {
      const { slider, onChange, at } = touchable(50);

      act(() => slider().props.onResponderGrant(at(100, 0)));
      act(() => slider().props.onResponderMove(at(103, 90)));

      expect(onChange).not.toHaveBeenCalled();
    });

    it('keeps the touch from touch down until the finger lifts', () => {
      const { slider, at } = touchable(50);

      act(() => slider().props.onResponderGrant(at(100)));
      expect(slider().props.onResponderTerminationRequest()).toBe(false);

      act(() => slider().props.onResponderMove(at(140)));
      expect(slider().props.onResponderTerminationRequest()).toBe(false);
    });

    it('shows a halo around the thumb while it is held', () => {
      const { slider, at, renderer } = touchable(50);
      const halos = () => renderer.root.findAll((node) => node.props.testID === 'slider-halo').length;
      expect(halos()).toBe(0);

      act(() => slider().props.onResponderGrant(at(100)));
      expect(halos()).toBeGreaterThan(0);

      act(() => slider().props.onResponderRelease(at(100)));
      expect(halos()).toBe(0);
    });

    it('marks each 10% step with a tick', () => {
      const { renderer } = touchable(50);
      const ticks = renderer.root.findAll((node) => node.props.testID === 'slider-tick' && node.props.style);

      expect(new Set(ticks.map((tick) => JSON.stringify(tick.props.style))).size).toBe(9);
    });
  });
});

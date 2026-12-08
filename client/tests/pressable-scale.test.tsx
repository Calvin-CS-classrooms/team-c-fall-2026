// Tests the shrink-on-press wrapper used by buttons and cards across the app.
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { PressableScale } from '@/components/pressable-scale';

function render(element: React.ReactElement) {
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(element);
  });
  return renderer;
}

// The outermost element that takes the press handlers.
function button(renderer: ReactTestRenderer) {
  return renderer.root.find((node) => typeof node.props.onPressIn === 'function' && node.props.accessibilityLabel === 'Go');
}

describe('PressableScale', () => {
  it('still calls onPress, onPressIn and onPressOut', () => {
    const onPress = jest.fn();
    const onPressIn = jest.fn();
    const onPressOut = jest.fn();
    const renderer = render(
      <PressableScale accessibilityLabel="Go" onPress={onPress} onPressIn={onPressIn} onPressOut={onPressOut}>
        <Text>Go</Text>
      </PressableScale>,
    );

    act(() => {
      button(renderer).props.onPressIn({});
      button(renderer).props.onPressOut({});
      button(renderer).props.onPress({});
    });

    expect(onPressIn).toHaveBeenCalledTimes(1);
    expect(onPressOut).toHaveBeenCalledTimes(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('passes the pressed state to a style function', () => {
    const style = jest.fn(({ pressed }: { pressed: boolean }) => ({ opacity: pressed ? 0.5 : 1 }));
    const renderer = render(
      <PressableScale accessibilityLabel="Go" style={style}>
        <Text>Go</Text>
      </PressableScale>,
    );

    expect(style).toHaveBeenLastCalledWith({ pressed: false });
    act(() => {
      button(renderer).props.onPressIn({});
    });
    expect(style).toHaveBeenLastCalledWith({ pressed: true });
  });
});

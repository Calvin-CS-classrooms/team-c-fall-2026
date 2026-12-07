import { useState } from 'react';
import {
  Animated,
  Platform,
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** How small a button gets while held down. */
export const PRESSED_SCALE = 0.96;

interface PressableScaleProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle> | ((state: { pressed: boolean }) => StyleProp<ViewStyle>);
  /** Override how small this button gets while held, e.g. less for wide cards. */
  scaleTo?: number;
}

/**
 * A Pressable that shrinks a little while held and springs back on release,
 * so taps feel physical instead of static. Use it in place of Pressable for
 * buttons, cards and links; keep plain Pressable for full-screen backdrops.
 *
 * Takes the same props as Pressable, including a style function.
 *
 * @param scaleTo - The scale while held (default 0.96).
 */
export function PressableScale({
  style,
  scaleTo = PRESSED_SCALE,
  disabled,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  // Created once and kept for the button's lifetime.
  const [scale] = useState(() => new Animated.Value(1));
  const [pressed, setPressed] = useState(false);

  const springTo = (toValue: number) => {
    Animated.spring(scale, {
      toValue,
      speed: 40,
      bounciness: 6,
      // The native driver is not available on the web.
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  };

  const handlePressIn = (event: GestureResponderEvent) => {
    setPressed(true);
    if (!disabled) springTo(scaleTo);
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    setPressed(false);
    springTo(1);
    onPressOut?.(event);
  };

  const baseStyle = typeof style === 'function' ? style({ pressed }) : style;

  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[baseStyle, { transform: [{ scale }] }]}
    />
  );
}

import { useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type ViewStyle,
} from 'react-native';

import { useScrollLock } from '@/components/scroll-lock';
import { Colors, DensityColors, DensityLabels, densityForCapacity } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { hasStartedDrag, SLIDER_STEP, stepValue, valueFromDrag, valueFromPosition } from '@/utils/slider';

interface CapacitySliderProps {
  value: number;
  onChange: (value: number) => void;
}

const THUMB_SIZE = 26;
// The thumb grows while it is held, so it's clear it is being moved.
const ACTIVE_THUMB_SIZE = 30;
// A soft ring around the held thumb, in the crowd level's colour.
const HALO_SIZE = 44;
// The touchable area is taller than the 8px track so it is easy to grab.
const TOUCH_HEIGHT = 48;
const TRACK_HEIGHT = 8;
// One tick per step, between the ends (10%, 20%, ... 90%).
const TICKS = Array.from({ length: 100 / SLIDER_STEP - 1 }, (_, index) => (index + 1) * SLIDER_STEP);
// On the web, stop the browser from scrolling the page while a finger is on the bar.
const WEB_NO_SCROLL = (Platform.OS === 'web' ? { touchAction: 'none' } : {}) as ViewStyle;

/**
 * A slider for choosing how crowded a place is (0-100%).
 *
 * Tap anywhere on the bar to jump there, or drag. Values snap to 10% steps,
 * marked by small ticks. The label shows the value with its crowd level
 * ("40% · Moderate"), and the fill colour matches that level. Screen-reader
 * users can swipe up or down to change it by 10%.
 *
 * Once a finger is on the bar, the slider keeps the touch until it lifts: the
 * page stops scrolling, and only the sideways movement counts, so the value
 * still follows the finger when it also drifts up or down. Touching the bar
 * changes nothing by itself: a tap jumps on release, and a drag starts after
 * a small sideways movement.
 *
 * @param value - Current crowd percentage (0-100).
 * @param onChange - Called with the new value when the user changes it.
 */
export function CapacitySlider({ value, onChange }: CapacitySliderProps) {
  // Measured width of the bar, used to turn pixel positions into percentages.
  const [trackWidth, setTrackWidth] = useState(0);
  // The current touch: where it began, the value at that moment, and whether
  // it has become a drag. Drag distance is measured from the start, so it is
  // added to the starting value, not the latest one (that made the thumb run ahead).
  const gesture = useRef({ startPageX: 0, startValue: value, dragging: false });
  // Whether a finger is on the bar, for the larger thumb and its halo.
  const [held, setHeld] = useState(false);
  // Pauses the surrounding ScrollView while the bar is held.
  const setScrollLocked = useScrollLock();

  const update = (next: number | undefined) => {
    if (next !== undefined && next !== value) onChange(next);
  };

  // Touch down: take the touch and stop the page scrolling. The value doesn't change yet.
  const onGrant = (event: GestureResponderEvent) => {
    // On the web, stop the mouse from selecting text on the page while dragging.
    if (Platform.OS === 'web') event.preventDefault();
    gesture.current = { startPageX: event.nativeEvent.pageX, startValue: value, dragging: false };
    setHeld(true);
    setScrollLocked(true);
  };

  // Only the sideways distance counts; moving up or down doesn't stop the drag.
  const onMove = (event: GestureResponderEvent) => {
    const dx = event.nativeEvent.pageX - gesture.current.startPageX;
    if (!gesture.current.dragging) {
      if (!hasStartedDrag(dx)) return;
      gesture.current.dragging = true;
    }
    update(valueFromDrag(gesture.current.startValue, dx, trackWidth));
  };

  // A touch that never became a drag is a tap: jump to where it landed. The
  // fill, ticks and thumb ignore touches (pointerEvents="none"), so locationX
  // is measured from the left edge of the bar, not the element under the finger.
  const onRelease = (event: GestureResponderEvent) => {
    if (!gesture.current.dragging) update(valueFromPosition(event.nativeEvent.locationX, trackWidth));
    endGesture();
  };

  const endGesture = () => {
    gesture.current.dragging = false;
    setHeld(false);
    setScrollLocked(false);
  };

  const density = densityForCapacity(value);
  const color = DensityColors[density];
  const label = DensityLabels[density];
  // Centre the thumb on the value. Before the bar is measured, keep it at the start.
  const centre = trackWidth > 0 ? (value / 100) * trackWidth : 0;
  const thumbSize = held ? ACTIVE_THUMB_SIZE : THUMB_SIZE;

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') update(stepValue(value, 1));
    if (event.nativeEvent.actionName === 'decrement') update(stepValue(value, -1));
  };

  return (
    <View>
      <View style={styles.valueRow}>
        <Text style={[styles.valueLabel, held && styles.valueLabelHeld, { color }]}>{`${value}% · ${label}`}</Text>
      </View>
      <View
        style={[styles.touchArea, WEB_NO_SCROLL]}
        onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Crowd rating"
        accessibilityValue={{ min: 0, max: 100, now: value, text: `${value}%, ${label}` }}
        // The web reads aria-value* props rather than accessibilityValue.
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={`${value}%, ${label}`}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={onAccessibilityAction}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={onGrant}
        onResponderMove={onMove}
        onResponderRelease={onRelease}
        onResponderTerminate={endGesture}
        // Keep the touch until the finger lifts, even if it moves up or down.
        onResponderTerminationRequest={() => false}>
        <View style={styles.track} pointerEvents="none">
          <View testID="slider-fill" pointerEvents="none" style={[styles.fill, { width: `${value}%`, backgroundColor: color }]} />
        </View>
        {trackWidth > 0
          ? TICKS.map((tick) => (
              <View
                key={tick}
                testID="slider-tick"
                pointerEvents="none"
                style={[
                  styles.tick,
                  { left: (tick / 100) * trackWidth - 1, backgroundColor: tick < value ? Colors.white : Colors.border },
                ]}
              />
            ))
          : null}
        {held ? (
          <View
            testID="slider-halo"
            pointerEvents="none"
            style={[styles.halo, { left: centre - HALO_SIZE / 2, backgroundColor: color }]}
          />
        ) : null}
        <View
          testID="slider-thumb"
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: centre - thumbSize / 2,
              top: (TOUCH_HEIGHT - thumbSize) / 2,
              width: thumbSize,
              height: thumbSize,
              borderRadius: thumbSize / 2,
              borderColor: color,
            },
          ]}
        />
      </View>
      <View style={styles.labelsRow}>
        <Text style={styles.endLabel}>Empty</Text>
        <Text style={styles.endLabel}>Packed</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  valueRow: {
    alignItems: 'center',
    marginBottom: 2,
  },
  valueLabel: {
    fontFamily: Typography.bold,
    fontSize: 14,
    // Dragging with a mouse on the web would otherwise select the labels.
    userSelect: 'none',
  },
  valueLabelHeld: {
    fontSize: 16,
  },
  touchArea: {
    height: TOUCH_HEIGHT,
    justifyContent: 'center',
  },
  track: {
    height: TRACK_HEIGHT,
    borderRadius: 999,
    backgroundColor: Colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  tick: {
    position: 'absolute',
    top: (TOUCH_HEIGHT - 4) / 2,
    width: 2,
    height: 4,
    borderRadius: 1,
  },
  halo: {
    position: 'absolute',
    top: (TOUCH_HEIGHT - HALO_SIZE) / 2,
    width: HALO_SIZE,
    height: HALO_SIZE,
    borderRadius: HALO_SIZE / 2,
    opacity: 0.18,
  },
  thumb: {
    position: 'absolute',
    backgroundColor: Colors.white,
    borderWidth: 3,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  labelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  endLabel: {
    fontFamily: Typography.medium,
    fontSize: 11,
    color: Colors.textMuted,
    userSelect: 'none',
  },
});

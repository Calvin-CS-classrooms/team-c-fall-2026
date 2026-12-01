import { useRef, useState } from 'react';
import { StyleSheet, Text, View, type AccessibilityActionEvent, type GestureResponderEvent } from 'react-native';

import { Colors, DensityColors, DensityLabels, densityForCapacity } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { isHorizontalDrag, stepValue, valueFromDrag, valueFromPosition } from '@/utils/slider';

interface CapacitySliderProps {
  value: number;
  onChange: (value: number) => void;
}

const THUMB_SIZE = 26;
// The thumb grows while it is being dragged, so it's clear it is held.
const ACTIVE_THUMB_SIZE = 32;
// The touchable area is taller than the 8px track so it is easy to grab.
const TOUCH_HEIGHT = 44;

/**
 * A slider for choosing how crowded a place is (0-100%).
 *
 * Tap anywhere on the bar to jump there, or drag sideways. Values snap to
 * 10% steps. The label shows the value with its crowd level ("40% · Moderate"),
 * and the fill colour matches that level. Screen-reader users can swipe up
 * or down to change it by 10%.
 *
 * To keep it from feeling too sensitive (usability testing), touching the bar
 * doesn't change anything by itself: a tap jumps on release, and a drag only
 * starts after a clear sideways movement. A mostly vertical movement is left
 * to the page, so scrolling past the slider doesn't move it.
 *
 * @param value - Current crowd percentage (0-100).
 * @param onChange - Called with the new value when the user changes it.
 */
export function CapacitySlider({ value, onChange }: CapacitySliderProps) {
  // Measured width of the bar, used to turn pixel positions into percentages.
  const [trackWidth, setTrackWidth] = useState(0);
  // The current touch: where it began, the value at that moment, and whether
  // it has become a sideways drag. Drag distance is measured from the start,
  // so it is added to the starting value, not the latest one (that made the
  // thumb run ahead).
  const gesture = useRef({ startPageX: 0, startPageY: 0, startValue: value, dragging: false });
  // Whether a drag is in progress, for the larger thumb.
  const [active, setActive] = useState(false);

  const update = (next: number | undefined) => {
    if (next !== undefined && next !== value) onChange(next);
  };

  // Touch down: only remember where it started. Nothing changes yet.
  const onGrant = (event: GestureResponderEvent) => {
    gesture.current = {
      startPageX: event.nativeEvent.pageX,
      startPageY: event.nativeEvent.pageY,
      startValue: value,
      dragging: false,
    };
  };

  // Moves only count once they are a clear sideways drag.
  const onMove = (event: GestureResponderEvent) => {
    const dx = event.nativeEvent.pageX - gesture.current.startPageX;
    const dy = event.nativeEvent.pageY - gesture.current.startPageY;
    if (!gesture.current.dragging) {
      if (!isHorizontalDrag(dx, dy)) return;
      gesture.current.dragging = true;
      setActive(true);
    }
    update(valueFromDrag(gesture.current.startValue, dx, trackWidth));
  };

  // A touch that never became a drag is a tap: jump to where it landed. The
  // fill and thumb ignore touches (pointerEvents="none"), so locationX is
  // measured from the left edge of the bar, not the element under the finger.
  const onRelease = (event: GestureResponderEvent) => {
    if (!gesture.current.dragging) update(valueFromPosition(event.nativeEvent.locationX, trackWidth));
    endGesture();
  };

  const endGesture = () => {
    gesture.current.dragging = false;
    setActive(false);
  };

  const density = densityForCapacity(value);
  const color = DensityColors[density];
  const label = DensityLabels[density];
  // Centre the thumb on the value. Before the bar is measured, keep it at the start.
  const thumbSize = active ? ACTIVE_THUMB_SIZE : THUMB_SIZE;
  const thumbLeft = trackWidth > 0 ? (value / 100) * trackWidth - thumbSize / 2 : -thumbSize / 2;

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') update(stepValue(value, 1));
    if (event.nativeEvent.actionName === 'decrement') update(stepValue(value, -1));
  };

  return (
    <View>
      <View style={styles.valueRow}>
        <Text style={[styles.valueLabel, { color }]}>{`${value}% · ${label}`}</Text>
      </View>
      <View
        style={styles.touchArea}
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
        // Until a sideways drag starts, let a surrounding ScrollView take the
        // touch (the student is scrolling the page); after that, keep it.
        onResponderTerminationRequest={() => !gesture.current.dragging}>
        <View style={styles.track} pointerEvents="none">
          <View testID="slider-fill" pointerEvents="none" style={[styles.fill, { width: `${value}%`, backgroundColor: color }]} />
        </View>
        <View
          testID="slider-thumb"
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: thumbLeft,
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
  },
  touchArea: {
    height: TOUCH_HEIGHT,
    justifyContent: 'center',
  },
  track: {
    height: 8,
    borderRadius: 999,
    backgroundColor: Colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  thumb: {
    position: 'absolute',
    backgroundColor: Colors.white,
    borderWidth: 3,
  },
  labelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  endLabel: {
    fontFamily: Typography.medium,
    fontSize: 11,
    color: Colors.textMuted,
  },
});

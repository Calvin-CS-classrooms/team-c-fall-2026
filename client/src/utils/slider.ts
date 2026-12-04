// Maths for the 0-100 percentage slider (crowd rating).

/**
 * Values snap to this many percent. 10% steps keep small finger movements from
 * changing the value (usability testing: the 5% slider felt too sensitive).
 */
export const SLIDER_STEP = 10;

/**
 * How far (in pixels) a finger must move sideways before it counts as dragging
 * the slider, so a finger resting on it doesn't nudge the value.
 */
export const DRAG_THRESHOLD_PX = 8;

/**
 * Whether a finger that has moved `dx` pixels sideways is dragging. Only the
 * sideways distance counts: moving up or down at the same time doesn't stop it.
 */
export function hasStartedDrag(dx: number, threshold = DRAG_THRESHOLD_PX): boolean {
  return Math.abs(dx) >= threshold;
}

function clampAndSnap(value: number, step: number): number {
  const snapped = Math.round(value / step) * step;
  return Math.min(Math.max(snapped, 0), 100);
}

/**
 * The value for a touch at `x` pixels from the left edge of a track
 * `trackWidth` pixels wide, snapped to the step and clamped to 0-100.
 *
 * @returns The value, or undefined when the track has not been measured yet.
 */
export function valueFromPosition(x: number, trackWidth: number, step = SLIDER_STEP): number | undefined {
  if (trackWidth <= 0) return undefined;
  return clampAndSnap((x / trackWidth) * 100, step);
}

/**
 * The value after dragging `dx` pixels from where the drag started.
 *
 * `dx` is the total distance since the drag began, so it must be applied to
 * the value at the start of the drag. Adding it to the latest value instead
 * counts the same movement again on every move and the thumb runs ahead.
 */
export function valueFromDrag(startValue: number, dx: number, trackWidth: number, step = SLIDER_STEP): number {
  if (trackWidth <= 0) return startValue;
  return clampAndSnap(startValue + (dx / trackWidth) * 100, step);
}

/**
 * One step up (+1) or down (-1), used for screen-reader swipes. A value
 * between steps moves to the next step in that direction.
 */
export function stepValue(value: number, direction: 1 | -1, step = SLIDER_STEP): number {
  const next = direction > 0 ? Math.floor(value / step) * step + step : Math.ceil(value / step) * step - step;
  return Math.min(Math.max(next, 0), 100);
}

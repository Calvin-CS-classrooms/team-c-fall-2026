// Tests the maths behind the crowd-rating slider: turning a touch position or
// a drag into a value, snapping to steps, and stepping for screen readers.
import { DRAG_THRESHOLD_PX, isHorizontalDrag, SLIDER_STEP, stepValue, valueFromDrag, valueFromPosition } from '@/utils/slider';

describe('valueFromPosition', () => {
  it('turns a position on the track into a percentage, snapped to the step', () => {
    expect(SLIDER_STEP).toBe(10);
    expect(valueFromPosition(100, 200)).toBe(50);
    expect(valueFromPosition(88, 200)).toBe(40); // 44% snaps to 40
    expect(valueFromPosition(92, 200)).toBe(50); // 46% snaps to 50
  });

  it('clamps positions before the start or past the end of the track', () => {
    expect(valueFromPosition(-30, 200)).toBe(0);
    expect(valueFromPosition(260, 200)).toBe(100);
  });

  it('returns undefined before the track has been measured', () => {
    expect(valueFromPosition(50, 0)).toBeUndefined();
  });
});

describe('valueFromDrag', () => {
  it('moves from the value where the drag started', () => {
    // Started at 50; dragged 20px right on a 200px track = +10%.
    expect(valueFromDrag(50, 20, 200)).toBe(60);
    expect(valueFromDrag(50, -40, 200)).toBe(30);
  });

  it('ignores movements smaller than half a step', () => {
    // 8px on a 200px track is 4%, which rounds back to the start value.
    expect(valueFromDrag(50, 8, 200)).toBe(50);
  });

  it('does not compound as the drag continues', () => {
    // The gesture distance is cumulative, so each move must use the start value.
    // The old slider added it to the latest value, so the thumb ran ahead.
    const start = 50;
    const moves = [20, 40, 60, 80].map((dx) => valueFromDrag(start, dx, 200));

    expect(moves).toEqual([60, 70, 80, 90]);
  });

  it('stays within 0-100', () => {
    expect(valueFromDrag(90, 100, 200)).toBe(100);
    expect(valueFromDrag(10, -100, 200)).toBe(0);
  });

  it('keeps the start value before the track has been measured', () => {
    expect(valueFromDrag(35, 40, 0)).toBe(35);
  });
});

describe('stepValue', () => {
  it('moves one step up or down', () => {
    expect(stepValue(40, 1)).toBe(50);
    expect(stepValue(40, -1)).toBe(30);
  });

  it('snaps an off-step value to the next step in that direction', () => {
    expect(stepValue(42, 1)).toBe(50);
    expect(stepValue(42, -1)).toBe(40);
  });

  it('stays within 0-100', () => {
    expect(stepValue(100, 1)).toBe(100);
    expect(stepValue(0, -1)).toBe(0);
  });
});

describe('isHorizontalDrag', () => {
  it('ignores tiny movements, so resting a finger on the slider changes nothing', () => {
    expect(isHorizontalDrag(DRAG_THRESHOLD_PX - 1, 0)).toBe(false);
    expect(isHorizontalDrag(DRAG_THRESHOLD_PX, 0)).toBe(true);
    expect(isHorizontalDrag(-DRAG_THRESHOLD_PX, 0)).toBe(true);
  });

  it('ignores mostly vertical movements, which are the page scrolling', () => {
    expect(isHorizontalDrag(12, 30)).toBe(false);
    expect(isHorizontalDrag(30, 12)).toBe(true);
  });
});

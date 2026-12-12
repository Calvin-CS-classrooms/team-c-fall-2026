// Tests the rating form's two-step space picker: choose a building first, then
// a floor or area inside it.
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { RatingForm } from '@/components/rating-form';
import { AppProvider } from '@/context/app-context';
import { getLocationById } from '@/data/locations';
import { spaces } from '@/data/spaces';
import type { NewRatingInput, Rating } from '@/types';

function renderForm(props: { initialSpaceId?: number; defaultAnonymous?: boolean; editing?: Rating } = {}) {
  const onSubmit = jest.fn<void, [NewRatingInput]>();
  let renderer!: ReactTestRenderer;
  act(() => {
    renderer = create(
      <AppProvider>
        <RatingForm {...props} onSubmit={onSubmit} />
      </AppProvider>,
    );
  });
  return { renderer, onSubmit };
}

// Finds a pressable element by its accessibility label.
function pressable(renderer: ReactTestRenderer, label: string) {
  return renderer.root.find(
    (node) => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
  );
}

function press(renderer: ReactTestRenderer, label: string) {
  act(() => pressable(renderer, label).props.onPress());
}

// Labels of the options currently listed whose label starts with `prefix`.
function optionLabels(renderer: ReactTestRenderer, prefix: string): string[] {
  const labels = renderer.root
    .findAll(
      (node) => typeof node.props.onPress === 'function' && String(node.props.accessibilityLabel).startsWith(prefix),
    )
    .map((node) => String(node.props.accessibilityLabel).slice(prefix.length));
  return [...new Set(labels)];
}

const buildingNames = [...new Set(spaces.map((space) => getLocationById(space.locationId)?.name))];

describe('RatingForm space picker', () => {
  it('lists each building once', () => {
    const { renderer } = renderForm();

    press(renderer, `Building: ${buildingNames[0]}`);

    const listed = optionLabels(renderer, 'Choose building ');
    expect(listed).toEqual(buildingNames);
    expect(listed.filter((name) => name === 'Hekman Library')).toHaveLength(1);
  });

  it("lists only the chosen building's floors and areas", () => {
    const { renderer } = renderForm();

    press(renderer, 'Building: Hekman Library');
    press(renderer, 'Choose building Commons Dining Hall');
    press(renderer, "Floor or area: Johnny's Cave 1st Floor");

    expect(optionLabels(renderer, 'Choose space ')).toEqual([
      "Johnny's Cave 1st Floor",
      'Commons Dining 2nd Floor',
      'Commons Upper Crust 3rd Floor',
    ]);
  });

  it('submits the floor chosen inside the building', () => {
    const { renderer, onSubmit } = renderForm();

    press(renderer, 'Building: Hekman Library');
    press(renderer, 'Choose building Hekman Library');
    press(renderer, 'Floor or area: Hekman Library Basement 1st Floor');
    press(renderer, 'Choose space Hekman Library 3rd Floor');
    press(renderer, 'Submit rating');

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ spaceId: 3 }));
  });

  it("switching buildings selects the new building's first space", () => {
    const { renderer, onSubmit } = renderForm({ initialSpaceId: 4 });

    press(renderer, 'Building: Hekman Library');
    press(renderer, 'Choose building Commons Dining Hall');
    press(renderer, 'Submit rating');

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ spaceId: 22 }));
  });

  it('keeps the chosen floor when the same building is picked again', () => {
    const { renderer, onSubmit } = renderForm({ initialSpaceId: 3 });

    press(renderer, 'Building: Hekman Library');
    press(renderer, 'Choose building Hekman Library');
    press(renderer, 'Submit rating');

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ spaceId: 3 }));
  });

  it('preselects the building and floor of initialSpaceId', () => {
    const { renderer } = renderForm({ initialSpaceId: 4 });

    expect(pressable(renderer, 'Building: Hekman Library')).toBeDefined();
    expect(pressable(renderer, 'Floor or area: Hekman Library 4th Floor')).toBeDefined();
  });
});

describe('RatingForm anonymity', () => {
  function anonymousSwitch(renderer: ReactTestRenderer) {
    return renderer.root.find(
      (node) =>
        node.props.accessibilityRole === 'switch' &&
        node.props.accessibilityLabel === 'Post anonymously' &&
        typeof node.props.onPress === 'function',
    );
  }

  it('has a Post anonymously switch, off by default', () => {
    const { renderer } = renderForm();

    expect(anonymousSwitch(renderer).props.accessibilityState).toEqual(expect.objectContaining({ checked: false }));
  });

  it('starts on when the student has Anonymous Mode on', () => {
    const { renderer } = renderForm({ defaultAnonymous: true });

    expect(anonymousSwitch(renderer).props.accessibilityState).toEqual(expect.objectContaining({ checked: true }));
  });

  it('submits the choice with the rating', () => {
    const { renderer, onSubmit } = renderForm();

    act(() => anonymousSwitch(renderer).props.onPress());
    press(renderer, 'Submit rating');

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ isAnonymous: true }));
  });

  it('submits with the name shown when the switch is left off', () => {
    const { renderer, onSubmit } = renderForm();

    press(renderer, 'Submit rating');

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ isAnonymous: false }));
  });
  it('sends a trimmed title, and no visit time when the student rates now', () => {
    const { renderer, onSubmit } = renderForm();

    act(() =>
      renderer.root.findByProps({ accessibilityLabel: 'Rating title' }).props.onChangeText('  Quiet after lunch '),
    );
    press(renderer, 'Submit rating');

    const [input] = onSubmit.mock.calls[0];
    expect(input.title).toBe('Quiet after lunch');
    expect(input.visitedAt).toBeUndefined();
  });

  it('sends the hour and minute picked for earlier today', () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 15, 20) });
    try {
      const { renderer, onSubmit } = renderForm();

      press(renderer, 'Earlier today');
      press(renderer, '9');
      press(renderer, ':30');
      press(renderer, 'AM');
      press(renderer, 'Submit rating');

      const [input] = onSubmit.mock.calls[0];
      expect(new Date(input.visitedAt!)).toEqual(new Date(2026, 11, 7, 9, 30));
    } finally {
      jest.useRealTimers();
    }
  });

  it("won't submit a time later than now", () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 15, 20) });
    try {
      const { renderer, onSubmit } = renderForm();

      press(renderer, 'Earlier today');
      press(renderer, '5');
      press(renderer, 'PM');
      press(renderer, 'Submit rating');

      expect(onSubmit).not.toHaveBeenCalled();
      const text = renderer.root
        .findAll((node) => typeof node.props.children === 'string')
        .map((node) => node.props.children);
      expect(text.some((line: string) => line.includes("hasn't happened yet today"))).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('RatingForm editing', () => {
  // Posted at 2:00 PM about 11:30 AM.
  const posted: Rating = {
    id: 7,
    userId: 1,
    spaceId: 3,
    createdAt: new Date(2026, 11, 7, 14, 0).toISOString(),
    visitedAt: new Date(2026, 11, 7, 11, 30).toISOString(),
    numStars: 2,
    crowdRating: 85,
    perceivedNoise: 'loud',
    description: 'Packed',
    numUpvotes: 0,
    isAnonymous: true,
    title: 'Finals rush',
  };

  function textOf(renderer: ReactTestRenderer) {
    return renderer.root
      .findAll((node) => typeof node.props.children === 'string')
      .map((node) => node.props.children as string);
  }

  it("starts with the rating's values and keeps them after saving", () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 16, 0) });
    try {
      const { renderer, onSubmit } = renderForm({ editing: posted });
      press(renderer, 'Submit rating');

      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          spaceId: 3,
          numStars: 2,
          crowdRating: 85,
          perceivedNoise: 'loud',
          description: 'Packed',
          isAnonymous: true,
          title: 'Finals rush',
          visitedAt: posted.visitedAt,
        }),
      );
      expect(renderer.root.findByProps({ accessibilityLabel: 'Rating title' }).props.value).toBe('Finals rush');
    } finally {
      jest.useRealTimers();
    }
  });

  it("won't move the visit after the time it was posted", () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 7, 18, 0) });
    try {
      const { renderer, onSubmit } = renderForm({ editing: posted });
      press(renderer, '3');
      press(renderer, 'PM');
      press(renderer, 'Submit rating');

      expect(onSubmit).not.toHaveBeenCalled();
      expect(textOf(renderer).some((line) => line.includes('after you posted this rating at 2:00 PM'))).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });

  it('locks the visit time the day after posting', () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 8, 9, 0) });
    try {
      const { renderer, onSubmit } = renderForm({ editing: posted });

      expect(renderer.root.findAll((node) => node.props.accessibilityLabel === 'Earlier')).toHaveLength(0);
      press(renderer, 'Submit rating');
      expect(onSubmit.mock.calls[0][0].visitedAt).toBeUndefined();
    } finally {
      jest.useRealTimers();
    }
  });
});

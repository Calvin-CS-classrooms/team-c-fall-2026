import { useState, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { CapacitySlider } from '@/components/capacity-slider';
import { Chip } from '@/components/chip';
import { PressableScale } from '@/components/pressable-scale';
import { StarRating } from '@/components/star-rating';
import { ToggleSwitch } from '@/components/toggle-switch';
import { Colors, NoiseLabels } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { useAppData } from '@/context/app-context';
import { getLocationById } from '@/data/locations';
import type { NewRatingInput, NoiseLevel, Rating } from '@/types';
import { shortSpaceName } from '@/utils/explore';
import { canChangeVisitTime } from '@/utils/rating-edit';
import {
  clockTimeFrom,
  dateFromClockTime,
  formatClockTime,
  isEarlierVisit,
  MAX_TITLE_LENGTH,
  MINUTE_STEP,
  ratingTime,
  type ClockTime,
} from '@/utils/rating-time';

const NOISE_LEVELS: NoiseLevel[] = ['whisper', 'lowBuzz', 'social', 'loud'];
const HOURS = Array.from({ length: 12 }, (_, index) => index + 1);
const MINUTES = Array.from({ length: 60 / MINUTE_STEP }, (_, index) => index * MINUTE_STEP);

interface RatingFormProps {
  initialSpaceId?: number;
  /** Whether Post anonymously starts on. Defaults to the Anonymous Mode setting. */
  defaultAnonymous?: boolean;
  onSubmit: (input: NewRatingInput) => void;
  submitLabel?: string;
  /**
   * One of your ratings to edit. The form starts with its values, the space
   * is shown but can't change, and the visit time is picked on the day it was
   * posted (and locked once that day has passed).
   */
  editing?: Rating;
}

/**
 * The rating form, shown on the ratings screen (only after the user has
 * been verified). Lets the user pick a building and then a floor or area
 * inside it, a 5-star overall rating,
 * a crowd rating slider, noise level chips, when they were there (now, or an
 * hour and minute earlier today), an optional title and tip, and a submit
 * button.
 *
 * @param initialSpaceId - Space preselected when the form opens.
 * @param onSubmit - Called with the completed rating when submitted.
 * @param submitLabel - Text for the submit button.
 * @param editing - A rating to edit instead of posting a new one.
 */
export function RatingForm({
  initialSpaceId,
  defaultAnonymous,
  onSubmit,
  submitLabel = 'Submit Rating',
  editing,
}: RatingFormProps) {
  const { spaces, settings } = useAppData();
  // Whether this rating hides the author. Starts from Anonymous Mode but can be
  // changed for each rating.
  const [anonymous, setAnonymous] = useState(
    editing ? Boolean(editing.isAnonymous) : (defaultAnonymous ?? settings.anonymousMode),
  );
  const [spaceId, setSpaceId] = useState(editing?.spaceId ?? initialSpaceId ?? spaces[0].id);
  // Which picker list is open, if any. Only one is open at a time.
  const [openPicker, setOpenPicker] = useState<'building' | 'space' | null>(null);
  const [capacity, setCapacity] = useState(editing?.crowdRating ?? 50);
  const [noise, setNoise] = useState<NoiseLevel>(editing?.perceivedNoise ?? 'lowBuzz');
  const [stars, setStars] = useState(editing?.numStars ?? 4);
  const [comment, setComment] = useState(editing?.description ?? '');
  const [title, setTitle] = useState(editing?.title ?? '');
  // Null means "now" (or, when editing, the time it was posted); otherwise the
  // hour and minute picked for earlier that day.
  const [visitTime, setVisitTime] = useState<ClockTime | null>(() =>
    editing && isEarlierVisit(editing) ? clockTimeFrom(new Date(ratingTime(editing))) : null,
  );
  const [timeError, setTimeError] = useState<string | null>(null);
  // An edit can only move the visit time on the day the rating was posted.
  const [timeEditable] = useState(() => !editing || canChangeVisitTime(editing, new Date()));
  // When editing, the picked time is on the posting day and can't be after posting.
  const postedAt = editing ? new Date(editing.createdAt) : null;

  // Resolve the selected space object; falls back to the first space if the
  // stored id no longer matches (e.g. data changed).
  const selectedSpace = spaces.find((space) => space.id === spaceId) ?? spaces[0];
  const selectedLocation = getLocationById(selectedSpace.locationId);

  // Each building once, in the order its first space appears. The building is
  // derived from the selected space, so the two pickers can never disagree.
  const buildingIds = [...new Set(spaces.map((space) => space.locationId))];
  const buildingSpaces = spaces.filter((space) => space.locationId === selectedSpace.locationId);

  const togglePicker = (picker: 'building' | 'space') =>
    setOpenPicker((current) => (current === picker ? null : picker));

  // Choosing a different building selects its first floor/area so the form
  // stays valid; the user can then refine it in the second picker. Picking
  // the building that is already selected keeps the current floor.
  const chooseBuilding = (locationId: number) => {
    if (locationId !== selectedSpace.locationId) {
      const firstSpace = spaces.find((space) => space.locationId === locationId);
      if (firstSpace) setSpaceId(firstSpace.id);
    }
    setOpenPicker(null);
  };

  // Builds the rating payload and submits it, then resets the form fields
  // (comment) so it's ready for the next entry.
  const chooseVisitTime = (change: Partial<ClockTime>) => {
    setTimeError(null);
    setVisitTime((current) => ({
      ...(current ?? clockTimeFrom(new Date())),
      ...change,
    }));
  };

  const handleSubmit = () => {
    const latest = postedAt ?? new Date();
    const visitedAt = visitTime && timeEditable ? dateFromClockTime(visitTime, latest) : null;
    if (visitedAt && visitedAt.getTime() > latest.getTime()) {
      setTimeError(
        postedAt
          ? `${formatClockTime(visitedAt)} is after you posted this rating at ${formatClockTime(postedAt)}. Pick an earlier time.`
          : `${formatClockTime(visitedAt)} hasn't happened yet today. Pick an earlier time, or Now.`,
      );
      return;
    }
    onSubmit({
      spaceId: selectedSpace.id,
      numStars: stars,
      crowdRating: capacity,
      perceivedNoise: noise,
      description: comment.trim() || undefined,
      isAnonymous: anonymous,
      title: title.trim() || undefined,
      visitedAt: visitedAt?.toISOString(),
    });
    // A new rating clears the form for the next one; an edit keeps its values.
    if (editing) return;
    setComment('');
    setTitle('');
    setVisitTime(null);
  };

  return (
    <View style={styles.container}>
      {editing ? (
        <>
          <Text style={styles.label}>Space</Text>
          <View
            style={styles.fixedSpace}
            accessibilityLabel={`Space: ${selectedSpace.name}, ${selectedLocation?.name ?? ''}`}>
            <Ionicons name="location-outline" size={18} color={Colors.maroon} />
            <View style={styles.fixedSpaceText}>
              <Text style={styles.pickerText}>
                {selectedLocation
                  ? `${shortSpaceName(selectedSpace.name, selectedLocation.name)} · ${selectedLocation.name}`
                  : selectedSpace.name}
              </Text>
              <Text style={styles.fixedSpaceHint}>To rate another space, delete this rating and rate again.</Text>
            </View>
          </View>
        </>
      ) : (
        <>
          <Text style={styles.label}>Building</Text>
          <PickerField
            icon="business-outline"
            accessibilityLabel={`Building: ${selectedLocation?.name ?? `Location ${selectedSpace.locationId}`}`}
            value={selectedLocation?.name ?? `Location ${selectedSpace.locationId}`}
            open={openPicker === 'building'}
            onToggle={() => togglePicker('building')}
            options={buildingIds.map((locationId) => {
              const name = getLocationById(locationId)?.name ?? `Location ${locationId}`;
              return {
                key: locationId,
                label: name,
                accessibilityLabel: `Choose building ${name}`,
                selected: locationId === selectedSpace.locationId,
              };
            })}
            onSelect={chooseBuilding}
          />

          <Text style={styles.label}>Floor or area</Text>
          <PickerField
            icon="layers-outline"
            accessibilityLabel={`Floor or area: ${selectedSpace.name}`}
            value={selectedSpace.name}
            open={openPicker === 'space'}
            onToggle={() => togglePicker('space')}
            options={buildingSpaces.map((space) => ({
              key: space.id,
              label: space.name,
              accessibilityLabel: `Choose space ${space.name}`,
              selected: space.id === selectedSpace.id,
            }))}
            onSelect={(id) => {
              setSpaceId(id);
              setOpenPicker(null);
            }}
          />
        </>
      )}

      <Text style={styles.label}>Overall Rating</Text>
      <StarRating value={stars} onChange={setStars} size={28} />

      <Text style={styles.label}>Crowd Rating</Text>
      <CapacitySlider value={capacity} onChange={setCapacity} />

      <Text style={styles.label}>Noise Level</Text>
      <View style={styles.chipRow}>
        {NOISE_LEVELS.map((level) => (
          <Chip key={level} label={NoiseLabels[level]} selected={noise === level} onPress={() => setNoise(level)} />
        ))}
      </View>

      <Text style={styles.label}>When were you here?</Text>
      {!timeEditable && editing ? (
        <Text style={styles.timeLocked}>
          {formatClockTime(ratingTime(editing))} on {new Date(ratingTime(editing)).toLocaleDateString()}. The time
          can&apos;t change after the day you posted.
        </Text>
      ) : (
        <>
          <View style={styles.chipRow}>
            <Chip
              label={postedAt ? `When posted (${formatClockTime(postedAt)})` : 'Now'}
              icon="flash-outline"
              selected={visitTime === null}
              onPress={() => {
                setVisitTime(null);
                setTimeError(null);
              }}
            />
            <Chip
              label={postedAt ? 'Earlier' : 'Earlier today'}
              icon="time-outline"
              selected={visitTime !== null}
              onPress={() => chooseVisitTime({})}
            />
          </View>
          {visitTime ? (
            <View style={styles.timePicker}>
              <Text style={styles.timeHeading}>Hour</Text>
              <View style={styles.chipRow}>
                {HOURS.map((hour) => (
                  <Chip
                    key={hour}
                    label={String(hour)}
                    selected={visitTime.hour === hour}
                    onPress={() => chooseVisitTime({ hour })}
                  />
                ))}
              </View>
              <Text style={styles.timeHeading}>Minute</Text>
              <View style={styles.chipRow}>
                {MINUTES.map((minute) => (
                  <Chip
                    key={minute}
                    label={`:${String(minute).padStart(2, '0')}`}
                    selected={visitTime.minute === minute}
                    onPress={() => chooseVisitTime({ minute })}
                  />
                ))}
              </View>
              <View style={styles.chipRow}>
                <Chip label="AM" selected={!visitTime.pm} onPress={() => chooseVisitTime({ pm: false })} />
                <Chip label="PM" selected={visitTime.pm} onPress={() => chooseVisitTime({ pm: true })} />
              </View>
              <Text style={styles.timeSummary}>
                Rating for {formatClockTime(dateFromClockTime(visitTime, postedAt ?? new Date()))}{' '}
                {postedAt ? 'that day' : 'today'}
              </Text>
            </View>
          ) : null}
          {timeError ? <Text style={styles.timeError}>{timeError}</Text> : null}
        </>
      )}

      <View style={styles.anonymousRow}>
        <View style={styles.anonymousText}>
          <Text style={styles.anonymousTitle}>Post anonymously</Text>
          <Text style={styles.anonymousSubtitle}>
            {anonymous ? 'Shown as "Anonymous user"' : 'Your name is shown with this rating'}
          </Text>
        </View>
        <ToggleSwitch value={anonymous} onValueChange={setAnonymous} accessibilityLabel="Post anonymously" />
      </View>

      <Text style={styles.label}>Title (optional)</Text>
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder="e.g. Quiet after lunch"
        placeholderTextColor={Colors.textMuted}
        style={[styles.textInput, styles.titleInput]}
        maxLength={MAX_TITLE_LENGTH}
        accessibilityLabel="Rating title"
      />

      <Text style={styles.label}>Add a tip (optional)</Text>
      <TextInput
        value={comment}
        onChangeText={setComment}
        placeholder="e.g. Group rooms are booked until 9 PM"
        placeholderTextColor={Colors.textMuted}
        style={styles.textInput}
        multiline
      />

      <PressableScale
        style={styles.submitButton}
        onPress={handleSubmit}
        accessibilityRole="button"
        accessibilityLabel="Submit rating">
        <Text style={styles.submitText}>{submitLabel}</Text>
      </PressableScale>
    </View>
  );
}

interface PickerOption {
  key: number;
  label: string;
  accessibilityLabel: string;
  selected: boolean;
}

interface PickerFieldProps {
  icon: ComponentProps<typeof Ionicons>['name'];
  accessibilityLabel: string;
  value: string;
  open: boolean;
  onToggle: () => void;
  options: PickerOption[];
  onSelect: (key: number) => void;
}

// A tappable field showing the current choice; tapping it expands a list of
// options below it, with a checkmark on the selected one.
function PickerField({ icon, accessibilityLabel, value, open, onToggle, options, onSelect }: PickerFieldProps) {
  return (
    <>
      <PressableScale
        style={styles.picker}
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ expanded: open }}>
        <View style={styles.pickerLeft}>
          <Ionicons name={icon} size={16} color={Colors.maroon} />
          <Text style={styles.pickerText}>{value}</Text>
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={Colors.textSecondary} />
      </PressableScale>
      {open ? (
        <View style={styles.pickerList}>
          {options.map((option) => (
            <PressableScale
              key={option.key}
              style={styles.pickerOption}
              onPress={() => onSelect(option.key)}
              accessibilityRole="button"
              accessibilityLabel={option.accessibilityLabel}
              accessibilityState={{ selected: option.selected }}>
              <Text style={[styles.pickerOptionText, option.selected && styles.pickerOptionTextActive]}>
                {option.label}
              </Text>
              {option.selected ? <Ionicons name="checkmark" size={16} color={Colors.maroon} /> : null}
            </PressableScale>
          ))}
        </View>
      ) : null}
    </>
  );
}

// Scrollable wrapper around RatingForm, for use in contexts where the form
// needs to scroll independently (e.g. inside a modal or sheet).
export function RatingFormScroll(props: RatingFormProps) {
  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <RatingForm {...props} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  label: {
    fontFamily: Typography.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
    marginTop: 14,
    marginBottom: 6,
  },
  picker: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: Colors.surfaceAlt,
  },
  fixedSpace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: Colors.surfaceAlt,
  },
  fixedSpaceText: {
    flex: 1,
    gap: 2,
  },
  fixedSpaceHint: {
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  timeLocked: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  pickerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickerText: {
    fontFamily: Typography.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  pickerList: {
    marginTop: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  pickerOptionText: {
    fontFamily: Typography.medium,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  pickerOptionTextActive: {
    color: Colors.maroon,
    fontFamily: Typography.semiBold,
  },
  anonymousRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: Colors.surfaceAlt,
  },
  anonymousText: {
    flex: 1,
  },
  anonymousTitle: {
    fontFamily: Typography.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  anonymousSubtitle: {
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timePicker: {
    marginTop: 10,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    backgroundColor: Colors.surface,
  },
  timeHeading: {
    fontFamily: Typography.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  timeSummary: {
    fontFamily: Typography.semiBold,
    fontSize: 13,
    color: Colors.maroon,
  },
  timeError: {
    marginTop: 8,
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.danger,
  },
  titleInput: {
    minHeight: 0,
  },
  textInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: 12,
    minHeight: 70,
    textAlignVertical: 'top',
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textPrimary,
    backgroundColor: Colors.surfaceAlt,
  },
  submitButton: {
    marginTop: 18,
    backgroundColor: Colors.maroon,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitText: {
    fontFamily: Typography.bold,
    fontSize: 15,
    color: Colors.white,
  },
});

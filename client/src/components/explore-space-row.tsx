import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { CapacityMeter } from '@/components/capacity-meter';
import { PressableScale } from '@/components/pressable-scale';
import { Colors, NoiseLabels } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import type { Space } from '@/types';
import type { RatingSummary } from '@/utils/space-reviews';

interface ExploreSpaceRowProps {
  space: Space;
  summary: RatingSummary;
  /** The name to show, e.g. without the building's name in front. Defaults to the space's name. */
  displayName?: string;
  onPress: () => void;
}

/** "4.6 · 12 reviews · Whisper", or "No reviews yet · Whisper". */
export function spaceRowDetails(space: Space, { average, count }: RatingSummary): string {
  const reviews = count === 0 ? 'No reviews yet' : `${average.toFixed(1)} · ${count} ${count === 1 ? 'review' : 'reviews'}`;
  return `${reviews} · ${NoiseLabels[space.currentNoiseLevel]}`;
}

/**
 * One space in the Explore list, text only: the space's name, its star
 * average, review count and noise, and a bar showing how busy it is. The
 * building's photo is shown once in the group heading instead.
 * Tapping it opens the space's reviews.
 */
export function ExploreSpaceRow({ space, summary, displayName = space.name, onPress }: ExploreSpaceRowProps) {
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.98}
      accessibilityRole="button"
      accessibilityLabel={`${space.name}, ${spaceRowDetails(space, summary)}, ${space.crowdRating}% busy`}
      style={styles.row}>
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>
          {displayName}
        </Text>
        <View style={styles.detailRow}>
          {summary.count > 0 ? <Ionicons name="star" size={12} color={Colors.gold} /> : null}
          <Text style={styles.details} numberOfLines={1}>
            {spaceRowDetails(space, summary)}
          </Text>
        </View>
        <CapacityMeter capacity={space.crowdRating} showLabel={false} />
      </View>
      <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
  },
  body: {
    flex: 1,
    gap: 4,
  },
  name: {
    fontFamily: Typography.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  details: {
    flex: 1,
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
});

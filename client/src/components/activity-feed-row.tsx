import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { Colors, NoiseLabels } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { formatMinutesAgo } from '@/utils/format';
import type { ActivityFeedItem } from '@/types';

// Maps each noise level to a matching volume icon for the feed row.
const NOISE_ICON: Record<ActivityFeedItem['noise'], keyof typeof Ionicons.glyphMap> = {
  whisper: 'volume-mute',
  lowBuzz: 'volume-low',
  social: 'volume-medium',
  loud: 'volume-high',
};

/**
 * A single row in the live activity feed on the home screen. Displays a
 * location's current activity: its name, a message describing what's
 * happening, the noise level, and when it was last updated.
 * Built from real ratings by utils/activity-feed.ts.
 * 
 * @param item - The activity feed entry to render.
 * @param onPress - Opens the rating; without it the row can't be tapped.
 */
export function ActivityFeedRow({ item, onPress }: { item: ActivityFeedItem; onPress?: () => void }) {
  return (
    <PressableScale
      style={styles.row}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={onPress ? `Open rating for ${item.locationName}` : undefined}>
      <View style={styles.iconWrap}>
        <Ionicons name={NOISE_ICON[item.noise]} size={16} color={Colors.maroon} />
      </View>
      <View style={styles.content}>
        {/* The student's own headline comes first, with the place under it. */}
        {item.title ? (
          <Text style={styles.title} numberOfLines={2}>
            {item.title}
          </Text>
        ) : null}
        <Text style={[styles.location, item.title ? styles.locationUnderTitle : null]}>{item.locationName}</Text>
        <Text style={styles.message}>{item.message}</Text>
        <View style={styles.metaRow}>
          <Text style={styles.meta}>{NoiseLabels[item.noise]}</Text>
          {item.waitMinutes ? <Text style={styles.meta}>· {item.waitMinutes} min wait</Text> : null}
          <Text style={styles.meta}>· {formatMinutesAgo(item.minutesAgo)}</Text>
          {item.edited ? <Text style={styles.meta}>· Edited</Text> : null}
        </View>
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} /> : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: Typography.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  location: {
    fontFamily: Typography.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  locationUnderTitle: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  message: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 2,
  },
  meta: {
    fontFamily: Typography.medium,
    fontSize: 11,
    color: Colors.textMuted,
  },
});

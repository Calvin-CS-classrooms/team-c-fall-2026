import { StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import type { OpenStatus } from '@/utils/hours';

interface OpenStatusBadgeProps {
  status: OpenStatus;
  /** Show only "Open" or "Closed", for small spaces like cards and headings. */
  compact?: boolean;
}

/**
 * A small pill saying whether a building is open: green when open, grey when
 * closed. The full form adds when that changes ("Open · closes 1:00 AM").
 * Nothing is shown when the building's hours are unknown.
 */
export function OpenStatusBadge({ status, compact = false }: OpenStatusBadgeProps) {
  if (status.state === 'unknown') return null;
  const open = status.state === 'open';
  const text = compact ? (open ? 'Open' : 'Closed') : status.label;
  return (
    <View
      style={[styles.badge, open ? styles.openBadge : styles.closedBadge]}
      accessibilityLabel={status.label}
      testID="open-status">
      <View style={[styles.dot, { backgroundColor: open ? Colors.success : Colors.textMuted }]} />
      <Text style={[styles.text, { color: open ? Colors.success : Colors.textSecondary }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  openBadge: {
    backgroundColor: '#E7F3EC',
  },
  closedBadge: {
    backgroundColor: Colors.surfaceAlt,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  text: {
    fontFamily: Typography.semiBold,
    fontSize: 11,
  },
});

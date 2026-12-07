import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import type { FavoriteSpot } from '@/types';

const CATEGORY_ICON: Record<FavoriteSpot['category'], keyof typeof Ionicons.glyphMap> = {
  study: 'book-outline',
  dining: 'restaurant-outline',
  athletics: 'barbell-outline',
  events: 'calendar-outline',
};

interface FavoriteSpotRowProps {
  favorite: FavoriteSpot;
  onPress: () => void;
  onRemove: () => void;
}

export function FavoriteSpotRow({ favorite, onPress, onRemove }: FavoriteSpotRowProps) {
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View ${favorite.name}`}
        style={styles.spotButton}
        onPress={onPress}>
        <View style={styles.iconWrap}>
          <Ionicons name={CATEGORY_ICON[favorite.category]} size={16} color={Colors.maroon} />
        </View>
        <Text style={styles.name}>{favorite.name}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${favorite.name} from favorites`}
        onPress={onRemove}
        hitSlop={8}>
        <Ionicons name="close-circle" size={20} color={Colors.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  spotButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: {
    flex: 1,
    fontFamily: Typography.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
});

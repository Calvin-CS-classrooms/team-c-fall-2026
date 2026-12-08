import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { PressableScale } from '@/components/pressable-scale';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';

interface AddActionSheetProps {
  visible: boolean;
  onClose: () => void;
  onRate: () => void;
  onSuggest: () => void;
}

/**
 * The menu the + tab opens: rate a space, or suggest a new one. In usability
 * testing, students expected + to add a spot rather than a rating, and couldn't
 * find the Suggest a Space screen, so + now offers both.
 */
export function AddActionSheet({ visible, onClose, onRate, onSuggest }: AddActionSheetProps) {
  return (
    <BottomSheet visible={visible} onClose={onClose} title="What would you like to add?">
      <View style={styles.options}>
        <AddOption
          icon="star-outline"
          title="Rate a space"
          subtitle="Share how busy, loud and comfortable a space is right now."
          onPress={onRate}
        />
        <AddOption
          icon="add-circle-outline"
          title="Suggest a new space"
          subtitle="Don't see your spot? Suggest it for other students to vote on."
          onPress={onSuggest}
        />
      </View>
    </BottomSheet>
  );
}

interface AddOptionProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  onPress: () => void;
}

function AddOption({ icon, title, subtitle, onPress }: AddOptionProps) {
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}>
      <View style={styles.iconCircle}>
        <Ionicons name={icon} size={22} color={Colors.maroon} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  options: {
    gap: 12,
    paddingBottom: 8,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  optionPressed: {
    backgroundColor: Colors.surfaceAlt,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceAlt,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: Typography.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
});

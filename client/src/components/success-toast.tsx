import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import type { SuccessNotice } from '@/context/app-context';

/** How long the confirmation stays on screen before hiding itself. */
export const SUCCESS_TOAST_MS = 3000;

interface SuccessToastProps {
  notice: SuccessNotice;
  onDismiss: () => void;
}

/**
 * A green check confirmation at the top of the screen, e.g. "Rating received".
 * It hides itself after a few seconds, or when tapped.
 *
 * @param notice - The message to show; a new id restarts the timer.
 * @param onDismiss - Called when the toast hides.
 */
export function SuccessToast({ notice, onDismiss }: SuccessToastProps) {
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const timer = setTimeout(onDismiss, SUCCESS_TOAST_MS);
    return () => clearTimeout(timer);
  }, [notice.id, onDismiss]);

  return (
    <View style={[styles.wrapper, { top: insets.top + 8 }]} pointerEvents="box-none">
      <Pressable
        onPress={onDismiss}
        style={styles.toast}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        accessibilityLabel={notice.message}
        accessibilityHint="Tap to dismiss">
        <View style={styles.check}>
          <Ionicons name="checkmark" size={16} color={Colors.surface} />
        </View>
        <Text style={styles.message}>{notice.message}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#E8F4EC',
    borderWidth: 1,
    borderColor: Colors.success,
    borderRadius: 999,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 18,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.success,
  },
  message: {
    fontFamily: Typography.bold,
    fontSize: 14,
    color: Colors.success,
  },
});

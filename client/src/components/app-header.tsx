import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  /** Optional element at the far right, e.g. the ? help button on Home. */
  rightAccessory?: React.ReactNode;
  /**
   * Whether to pad the top by the safe-area inset. Turn off when something
   * already sits above the header, e.g. a Back button. Defaults to true.
   */
  padTopInset?: boolean;
}

/**
 * The header shown at the top of each app page: the Calvin logo at the far
 * left (on every page), then the title and optional subtitle, and an optional
 * element at the far right. Pads the top by the safe-area inset so content
 * clears the device's notch/status bar.
 *
 * @param title - Main heading text.
 * @param subtitle - Optional secondary text under the title.
 * @param rightAccessory - Optional element at the far right.
 * @param padTopInset - Pad the top by the safe-area inset (default true).
 */
export function AppHeader({ title, subtitle, rightAccessory, padTopInset = true }: AppHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: (padTopInset ? insets.top : 0) + 12 }]}>
      <Image
        source={require('@/assets/images/calvin_logo.webp')}
        style={styles.logo}
        contentFit="contain"
        accessibilityLabel="Calvin University shield logo"
      />
      <View style={styles.text}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {rightAccessory ? <View style={styles.right}>{rightAccessory}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 14,
    backgroundColor: Colors.background,
  },
  logo: {
    width: 42,
    height: 42,
  },
  text: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: Typography.extraBold,
    fontSize: 22,
    color: Colors.textPrimary,
  },
  subtitle: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});

import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';

interface ProfileCardProps {
  name: string;
  email: string;
  onEditName?: () => void;
}

/**
 * The user's profile card on the profile screen. Shows a circular avatar
 * with the user's initials, their name, email, and a faint Calvin logo
 * watermark in the corner.
 *
 * @param name - The user's display name (used to derive the initials).
 * @param email - The user's email shown under the name.
 */
export function ProfileCard({ name, email, onEditName }: ProfileCardProps) {
  // Derive up to 2 uppercase initials from the name (e.g. "Calvin Student"
  // -> "CS") for the avatar.
  const initials = name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <View style={styles.card}>
      <Image source={require('@/assets/images/calvin_logo.webp')} style={styles.watermark} contentFit="contain" />
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials}</Text>
      </View>
      <View style={styles.nameRow}>
        <Text style={styles.name}>{name}</Text>
        {onEditName ? (
          <Pressable
            testID="edit-display-name"
            accessibilityRole="button"
            accessibilityLabel="Edit display name"
            onPress={onEditName}
            style={({ pressed }) => [styles.editButton, pressed && styles.editButtonPressed]}>
            <Ionicons name="pencil" size={15} color={Colors.white} />
          </Pressable>
        ) : null}
      </View>
      <Text style={styles.email}>{email}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.maroon,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    gap: 6,
    overflow: 'hidden',
  },
  watermark: {
    position: 'absolute',
    top: -20,
    right: -20,
    width: 120,
    height: 120,
    opacity: 0.12,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  avatarText: {
    fontFamily: Typography.extraBold,
    fontSize: 22,
    color: Colors.maroonDark,
  },
  name: {
    fontFamily: Typography.extraBold,
    fontSize: 18,
    color: Colors.white,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  editButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  editButtonPressed: {
    opacity: 0.7,
  },
  email: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.goldSoft,
    marginBottom: 6,
  },
});

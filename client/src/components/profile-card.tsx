import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { VerifiedBadge } from '@/components/verified-badge';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';

interface ProfileCardProps {
  name: string;
  email: string;
  onSaveName: (name: string) => void;
}

export function ProfileCard({ name, email, onSaveName }: ProfileCardProps) {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const [nameError, setNameError] = useState('');
  const initials = name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const saveName = () => {
    const trimmedName = draftName.trim();
    if (!trimmedName) {
      setNameError('Display name cannot be empty.');
      return;
    }

    onSaveName(trimmedName);
    setDraftName(trimmedName);
    setNameError('');
    setEditing(false);
  };

  const cancelEditing = () => {
    setDraftName(name);
    setNameError('');
    setEditing(false);
  };

  return (
    <View style={styles.card}>
      <Image source={require('@/assets/images/calvin_logo.webp')} style={styles.watermark} contentFit="contain" />
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{initials}</Text>
      </View>
      {editing ? (
        <View style={styles.editContainer}>
          <TextInput
            accessibilityLabel="Display name"
            autoFocus
            maxLength={40}
            onChangeText={(value) => {
              setDraftName(value);
              setNameError('');
            }}
            onSubmitEditing={saveName}
            returnKeyType="done"
            style={styles.nameInput}
            value={draftName}
          />
          <View style={styles.editActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save display name"
              onPress={saveName}
              style={styles.editButton}>
              <Ionicons name="checkmark" size={18} color={Colors.maroonDark} />
              <Text style={styles.editButtonText}>Save</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel editing display name"
              onPress={cancelEditing}
              style={styles.editButton}>
              <Ionicons name="close" size={18} color={Colors.maroonDark} />
              <Text style={styles.editButtonText}>Cancel</Text>
            </Pressable>
          </View>
          {nameError ? <Text style={styles.nameError}>{nameError}</Text> : null}
        </View>
      ) : (
        <View style={styles.nameRow}>
          <Text style={styles.name}>{name}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit display name"
            hitSlop={8}
            onPress={() => {
              setDraftName(name);
              setEditing(true);
            }}>
            <Ionicons name="create-outline" size={18} color={Colors.goldSoft} />
          </Pressable>
        </View>
      )}
      <Text style={styles.email}>{email}</Text>
      <VerifiedBadge label="calvin.edu SSO Verified" />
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
  editContainer: {
    width: '100%',
    alignItems: 'center',
    gap: 8,
  },
  nameInput: {
    width: '100%',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: Colors.white,
    color: Colors.textPrimary,
    textAlign: 'center',
    fontFamily: Typography.semiBold,
    fontSize: 16,
  },
  editActions: {
    flexDirection: 'row',
    gap: 10,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: Colors.goldSoft,
  },
  editButtonText: {
    color: Colors.maroonDark,
    fontFamily: Typography.semiBold,
    fontSize: 12,
  },
  nameError: {
    color: Colors.goldSoft,
    fontFamily: Typography.medium,
    fontSize: 12,
  },
  email: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.goldSoft,
    marginBottom: 6,
  },
});

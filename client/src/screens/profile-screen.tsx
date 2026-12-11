import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { AppHeader } from '@/components/app-header';
import { FavoriteSpotRow } from '@/components/favorite-spot-row';
import { ProfileCard } from '@/components/profile-card';
import { RatingHistoryRow } from '@/components/rating-history-row';
import { SettingToggleRow } from '@/components/setting-toggle-row';
import { TextField } from '@/components/text-field';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { useAppData } from '@/context/app-context';
import { confirmAction } from '@/utils/confirm';
import { groupFavoritesByBuilding } from '@/utils/favorites';
import { formatDate } from '@/utils/format';
import { isOwnRating } from '@/utils/ratings';

/**
 * Profile screen: shows the logged-in user's account info, account deletion
 * status, preference toggles (geolocation, anonymous mode, capacity alerts),
 * pinned favorite spots grouped by building, the student's rating history,
 * and log out / delete account buttons.
 */
export function ProfileScreen() {
  const {
    account,
    updateDisplayName,
    logOut,
    requestAccountDeletion,
    cancelAccountDeletion,
    finalizeAccountDeletion,
    favorites,
    removeFavorite,
    settings,
    toggleSetting,
    spaces,
    locations,
    ratings,
    markHelpful,
    deleteRating,
    setRatingAnonymous,
  } = useAppData();
  const router = useRouter();
  const [editingName, setEditingName] = useState(false);
  const [firstName, setFirstName] = useState(account?.firstName ?? '');
  const [lastName, setLastName] = useState(account?.lastName ?? '');
  const [nameError, setNameError] = useState('');
  const [savingName, setSavingName] = useState(false);

  const startEditingName = () => {
    setFirstName(account?.firstName ?? '');
    setLastName(account?.lastName ?? '');
    setNameError('');
    setEditingName(true);
  };

  const cancelEditingName = () => {
    setFirstName(account?.firstName ?? '');
    setLastName(account?.lastName ?? '');
    setNameError('');
    setEditingName(false);
  };

  const saveDisplayName = async () => {
    const trimmedFirstName = firstName.trim();
    const trimmedLastName = lastName.trim();
    if (!trimmedFirstName) {
      setNameError('Please enter a first name.');
      return;
    }
    if (trimmedFirstName.length > 50 || trimmedLastName.length > 50) {
      setNameError('Names must be 50 characters or fewer.');
      return;
    }

    setNameError('');
    setSavingName(true);
    const saved = await updateDisplayName(trimmedFirstName, trimmedLastName || null);
    setSavingName(false);
    if (saved) setEditingName(false);
  };

  // Pinned spaces under the building they're in.
  const favoriteBuildings = useMemo(
    () => groupFavoritesByBuilding(favorites, spaces, locations),
    [favorites, spaces, locations],
  );
  // The student's own ratings, newest first.
  const myRatings = useMemo(
    () =>
      ratings
        .filter((rating) => isOwnRating(rating, account?.id))
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [ratings, account?.id],
  );
  // "Hekman Library 3rd Floor · Hekman Library"
  const placeName = (spaceId: number) => {
    const space = spaces.find((candidate) => candidate.id === spaceId);
    if (!space) return `Space ${spaceId}`;
    const building = locations.find((location) => location.id === space.locationId);
    return building ? `${space.name} · ${building.name}` : space.name;
  };
  const handleRequestDeletion = () => {
    confirmAction({
      title: 'Delete your account?',
      message:
        'Your account will be permanently deleted in one week, so you have time to change your mind. ' +
        'Your ratings will stay up but will show as "Anonymous user".',
      confirmLabel: 'Schedule deletion',
      onConfirm: requestAccountDeletion,
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <AppHeader title="Profile" subtitle="Manage your account & preferences" />

        {account ? (
          <View style={styles.section}>
            <ProfileCard
              name={[account.firstName, account.lastName].filter(Boolean).join(' ')}
              email={account.email}
              onEditName={startEditingName}
            />
            {editingName ? (
              <View style={styles.nameEditor} testID="display-name-editor">
                <Text style={styles.sectionTitle}>Display Name</Text>
                <View style={styles.nameFields}>
                  <View style={styles.nameField}>
                    <TextField
                      label="First name"
                      testID="display-name-first"
                      value={firstName}
                      onChangeText={(value) => {
                        setFirstName(value);
                        setNameError('');
                      }}
                      maxLength={50}
                      autoComplete="given-name"
                    />
                  </View>
                  <View style={styles.nameField}>
                    <TextField
                      label="Last name (optional)"
                      testID="display-name-last"
                      value={lastName}
                      onChangeText={(value) => {
                        setLastName(value);
                        setNameError('');
                      }}
                      maxLength={50}
                      autoComplete="family-name"
                    />
                  </View>
                </View>
                {nameError ? <Text style={styles.fieldError}>{nameError}</Text> : null}
                <View style={styles.nameActions}>
                  <View style={styles.nameAction}>
                    <ActionButton label="Cancel" variant="outline" onPress={cancelEditingName} disabled={savingName} />
                  </View>
                  <View style={styles.nameAction}>
                    <ActionButton
                      label={savingName ? 'Saving...' : 'Save'}
                      onPress={saveDisplayName}
                      disabled={savingName}
                    />
                  </View>
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {account?.deletionScheduledFor ? (
          <View style={styles.section}>
            <View style={styles.deletionBanner}>
              <View style={styles.deletionHeader}>
                <Ionicons name="time-outline" size={18} color={Colors.danger} />
                <Text style={styles.deletionTitle}>Deletion scheduled</Text>
              </View>
              <Text style={styles.deletionText}>
                Your account will be permanently deleted on{' '}
                {formatDate(new Date(account.deletionScheduledFor).getTime())}. Your ratings will remain and show as
                &quot;Anonymous user&quot;.
              </Text>
              <ActionButton label="Keep My Account" variant="outline" onPress={cancelAccountDeletion} />
              <ActionButton label="Demo: finish deletion now" variant="ghost" onPress={finalizeAccountDeletion} />
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Preferences</Text>
          <View style={styles.card}>
            <SettingToggleRow
              icon="navigate-outline"
              title="Geolocation"
              subtitle="Detect your current campus location"
              value={settings.geolocation}
              onValueChange={() => toggleSetting('geolocation')}
            />
            <SettingToggleRow
              icon="eye-off-outline"
              title="Anonymous Mode"
              subtitle="Ratings you submit while on show as Anonymous user"
              value={settings.anonymousMode}
              onValueChange={() => toggleSetting('anonymousMode')}
            />
            <SettingToggleRow
              icon="notifications-outline"
              title="Capacity Push Alerts"
              subtitle="Get notified when your favorite spots open up"
              value={settings.capacityAlerts}
              onValueChange={() => toggleSetting('capacityAlerts')}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pinned Favorite Spots</Text>
          <View style={styles.card}>
            {favoriteBuildings.map(({ location, spaces: pinned }) => (
              <View key={location?.id ?? 'other'} style={styles.buildingGroup}>
                <Pressable
                  onPress={location ? () => router.push(`/location/${location.id}` as never) : undefined}
                  disabled={!location}
                  accessibilityRole={location ? 'button' : undefined}
                  style={styles.buildingHeading}>
                  <Ionicons name="business-outline" size={16} color={Colors.maroon} />
                  <Text style={styles.buildingName}>{location?.name ?? 'Other places'}</Text>
                  {location ? <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} /> : null}
                </Pressable>
                {pinned.map((space) => (
                  <FavoriteSpotRow key={space.id} name={space.name} onRemove={() => removeFavorite(space.id)} />
                ))}
              </View>
            ))}
            {favoriteBuildings.length === 0 ? (
              <Text style={styles.emptyText}>Pin spots from a building page to see them here.</Text>
            ) : null}
          </View>
        </View>

        {account ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Your Rating History</Text>
            <View style={styles.historyList}>
              {myRatings.map((rating) => (
                <RatingHistoryRow
                  key={rating.id}
                  rating={rating}
                  name={placeName(rating.spaceId)}
                  onMarkHelpful={() => markHelpful(rating.id)}
                  onDelete={() => deleteRating(rating.id)}
                  onSetAnonymous={(isAnonymous) => setRatingAnonymous(rating.id, isAnonymous)}
                />
              ))}
              {myRatings.length === 0 ? (
                <Text style={styles.emptyText}>No ratings yet. Tap + to rate a space.</Text>
              ) : null}
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <ActionButton label="Log Out" variant="outline" icon="log-out-outline" onPress={logOut} />
          {account && !account.deletionScheduledFor ? (
            <ActionButton label="Delete Account" variant="danger" icon="trash-outline" onPress={handleRequestDeletion} />
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 18,
    gap: 12,
  },
  sectionTitle: {
    fontFamily: Typography.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  nameEditor: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 12,
  },
  nameFields: {
    flexDirection: 'row',
    gap: 10,
  },
  nameField: {
    flex: 1,
  },
  nameActions: {
    flexDirection: 'row',
    gap: 10,
  },
  nameAction: {
    flex: 1,
  },
  fieldError: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.danger,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
  },
  deletionBanner: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.danger,
    padding: 16,
    gap: 10,
  },
  deletionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deletionTitle: {
    fontFamily: Typography.bold,
    fontSize: 15,
    color: Colors.danger,
  },
  deletionText: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  emptyText: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 12,
  },
  buildingGroup: {
    paddingTop: 6,
  },
  buildingHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
  },
  buildingName: {
    flex: 1,
    fontFamily: Typography.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  historyList: {
    gap: 10,
  },
});

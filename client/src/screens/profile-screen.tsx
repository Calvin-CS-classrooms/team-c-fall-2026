import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { AppHeader } from '@/components/app-header';
import { FavoriteSpotRow } from '@/components/favorite-spot-row';
import { PressableScale } from '@/components/pressable-scale';
import { ProfileCard } from '@/components/profile-card';
import { RatingSheetHost } from '@/components/rating-sheet-host';
import { RatingHistoryRow } from '@/components/rating-history-row';
import { SettingToggleRow } from '@/components/setting-toggle-row';
import { SuggestionHistoryRow } from '@/components/suggestion-history-row';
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
    voteOnRating,
    deleteRating,
    editRating,
    suggestions,
    deleteSuggestion,
  } = useAppData();
  const router = useRouter();
  // The rating whose comments are open, or null.
  const [openRatingId, setOpenRatingId] = useState<number | null>(null);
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
  // The spaces the student suggested, newest first.
  const mySuggestions = useMemo(
    () =>
      account
        ? suggestions
            .filter((suggestion) => suggestion.userId === account.id)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        : [],
    [suggestions, account],
  );
  const buildingName = (locationId: number) =>
    locations.find((location) => location.id === locationId)?.name ?? 'Campus';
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
            />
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
                <PressableScale
                  onPress={location ? () => router.push(`/location/${location.id}` as never) : undefined}
                  disabled={!location}
                  accessibilityRole={location ? 'button' : undefined}
                  style={styles.buildingHeading}>
                  <Ionicons name="business-outline" size={16} color={Colors.maroon} />
                  <Text style={styles.buildingName}>{location?.name ?? 'Other places'}</Text>
                  {location ? <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} /> : null}
                </PressableScale>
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
                  onVote={(vote) => voteOnRating(rating.id, vote)}
                  onOpenComments={() => setOpenRatingId(rating.id)}
                  onDelete={() => deleteRating(rating.id)}
                  onEdit={(changes) => editRating(rating.id, changes)}
                />
              ))}
              {myRatings.length === 0 ? (
                <Text style={styles.emptyText}>No ratings yet. Tap + to rate a space.</Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {account ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Your Suggestions</Text>
            <View style={styles.historyList}>
              {mySuggestions.map((suggestion) => (
                <SuggestionHistoryRow
                  key={suggestion.id}
                  suggestion={suggestion}
                  buildingName={buildingName(suggestion.locationId)}
                  onDelete={() => deleteSuggestion(suggestion.id)}
                />
              ))}
              {mySuggestions.length === 0 ? (
                <Text style={styles.emptyText}>No suggestions yet. Tap + to suggest a new space.</Text>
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
      <RatingSheetHost ratingId={openRatingId} onClose={() => setOpenRatingId(null)} />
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

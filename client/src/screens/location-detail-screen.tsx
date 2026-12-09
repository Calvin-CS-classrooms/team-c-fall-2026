import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/app-header';
import { LandmarkCard } from '@/components/landmark-card';
import { OpenStatusBadge } from '@/components/open-status-badge';
import { PressableScale } from '@/components/pressable-scale';
import { StarRating } from '@/components/star-rating';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { useAppData } from '@/context/app-context';
import { categories } from '@/data/categories';
import { getFloorById } from '@/data/floors';
import { getLocationById } from '@/data/locations';
import { getAmenityNamesForSpace } from '@/data/space-amenities';
import { useNow } from '@/hooks/use-now';
import { orderSpaces } from '@/utils/buildings';
import { openStatus, weekSchedule } from '@/utils/hours';
import { goBack } from '@/utils/navigation';
import { summarizeSpaces, summaryLabel } from '@/utils/space-reviews';

/**
 * Location detail screen: whether the building is open and its hours for the
 * week, the building's overall rating (every rating in any of its spaces) and
 * all of its spaces, each with its rating and reviews.
 * Reached by tapping a location on the explore screen.
 */
export function LocationDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const locationId = Number(id);
  const { isFavorite, toggleFavorite, spaces, ratings } = useAppData();

  const location = getLocationById(locationId);
  const now = useNow();
  const status = openStatus(location, now);
  const schedule = location?.weeklyHours?.length ? weekSchedule(location.weeklyHours) : [];
  // From app state, so ratings posted since the app opened count.
  // Pinned spaces first, then 1st floor to 5th floor, then A to Z.
  const locationSpaces = orderSpaces(
    spaces.filter((space) => space.locationId === locationId),
    isFavorite,
  );
  // Every rating in any of this building's spaces counts once.
  const buildingSummary = summarizeSpaces(
    ratings,
    locationSpaces.map((space) => space.id),
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <PressableScale style={styles.backRow} onPress={() => goBack(router)} accessibilityRole="button">
            <Ionicons name="chevron-back" size={18} color={Colors.maroon} />
            <Text style={styles.backText}>Back</Text>
          </PressableScale>
        </View>

        {/* The building's name right under Back, then its rating and description, then its photo. */}
        <AppHeader title={location?.name ?? 'Location'} subtitle="Spaces in this location" padTopInset={false} />

        <View style={styles.summarySection}>
          {location ? (
            <View style={styles.summaryRow} testID="building-rating">
              <StarRating value={buildingSummary.average} readOnly size={18} />
              <Text style={styles.summaryText}>{summaryLabel(buildingSummary)}</Text>
            </View>
          ) : null}
          {location ? <Text style={styles.description}>{location.description}</Text> : null}
        </View>

        {/* The building's photo, shown once here instead of on every space card. */}
        {location?.image ? (
          <View style={styles.section}>
            <Image
              source={location.image}
              style={styles.heroImage}
              contentFit="cover"
              accessibilityLabel={`Photo of ${location.name}`}
            />
          </View>
        ) : null}

        {schedule.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.hoursCard} testID="building-hours">
              <View style={styles.hoursHeader}>
                <Text style={styles.sectionTitle}>Hours</Text>
                <OpenStatusBadge status={status} />
              </View>
              {schedule.map((row) => {
                const today = row.dayOfWeek === now.getDay();
                return (
                  <View key={row.day} style={styles.hoursRow}>
                    <Text style={[styles.hoursDay, today && styles.hoursToday]}>{row.day}</Text>
                    <Text style={[styles.hoursTime, today && styles.hoursToday]}>{row.hours}</Text>
                  </View>
                );
              })}
              <Text style={styles.hoursNote}>Calvin ID card access hours. Breaks and exam weeks can differ.</Text>
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Spaces</Text>
          {locationSpaces.length > 0 ? (
            <View style={styles.spaceList}>
              {locationSpaces.map((space) => {
                const categoryName = categories.find((c) => c.id === space.categoryId)?.name ?? 'Space';
                const floor = getFloorById(space.floorId);
                return (
                  <LandmarkCard
                    key={space.id}
                    space={space}
                    name={space.name}
                    categoryName={categoryName}
                    floorName={floor?.name ?? 'Floor'}
                    amenities={getAmenityNamesForSpace(space.name)}
                    isFavorite={isFavorite(space.id)}
                    onToggleFavorite={() => toggleFavorite(space)}
                    onRate={() => router.push({ pathname: '/ratings', params: { spaceId: String(space.id) } })}
                    reviewCount={ratings.filter((rating) => rating.spaceId === space.id).length}
                    onSeeReviews={() => router.push(`/space/${space.id}` as never)}
                  />
                );
              })}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No spaces here yet</Text>
              <Text style={styles.emptySubtitle}>Check back soon.</Text>
            </View>
          )}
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
  // Sits right under the header, which already ends with bottom padding.
  summarySection: {
    paddingHorizontal: 20,
    gap: 12,
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    alignSelf: 'flex-start',
  },
  hoursCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 6,
  },
  hoursHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  hoursRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  hoursDay: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    width: 40,
  },
  hoursTime: {
    flex: 1,
    textAlign: 'right',
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  hoursToday: {
    fontFamily: Typography.bold,
    color: Colors.textPrimary,
  },
  hoursNote: {
    marginTop: 4,
    fontFamily: Typography.medium,
    fontSize: 11,
    color: Colors.textMuted,
  },
  heroImage: {
    width: '100%',
    height: 200,
    borderRadius: 18,
    backgroundColor: Colors.surfaceAlt,
  },
  backText: {
    fontFamily: Typography.semiBold,
    fontSize: 14,
    color: Colors.maroon,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryText: {
    fontFamily: Typography.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  description: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  sectionTitle: {
    fontFamily: Typography.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  spaceList: {
    gap: 14,
  },
  emptyState: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 20,
    alignItems: 'center',
    gap: 4,
  },
  emptyTitle: {
    fontFamily: Typography.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  emptySubtitle: {
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});

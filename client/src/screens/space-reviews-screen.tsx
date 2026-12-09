import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/app-header';
import { PressableScale } from '@/components/pressable-scale';
import { RatingSheetHost } from '@/components/rating-sheet-host';
import { ReviewCard } from '@/components/review-card';
import { StarRating } from '@/components/star-rating';
import { Colors, NoiseLabels } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { useAppData } from '@/context/app-context';
import { getUserById } from '@/data/users';
import { goBack } from '@/utils/navigation';
import { ratingAuthorLabel } from '@/utils/ratings';
import { reviewsForSpace, summarizeRatings, summaryLabel } from '@/utils/space-reviews';

/**
 * One space's page: its overall rating, how busy and loud it is now, and every
 * student's review, newest first. Opened from "See reviews" on a building page
 * or "See all reviews" in the live feed's pop-up.
 */
export function SpaceReviewsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const spaceId = Number(id);
  const { spaces, locations, ratings, account, voteOnRating } = useAppData();
  // The rating whose comments are open, or null.
  const [openRatingId, setOpenRatingId] = useState<number | null>(null);
  // The clock the "5 min ago" labels count from, read once when the page opens.
  const [now] = useState(() => Date.now());

  const space = spaces.find((candidate) => candidate.id === spaceId);
  const building = space ? locations.find((location) => location.id === space.locationId) : undefined;
  const reviews = useMemo(() => reviewsForSpace(ratings, spaceId), [ratings, spaceId]);
  const summary = summarizeRatings(reviews);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.section}>
          <PressableScale style={styles.backRow} onPress={() => goBack(router)} accessibilityRole="button">
            <Ionicons name="chevron-back" size={18} color={Colors.maroon} />
            <Text style={styles.backText}>Back</Text>
          </PressableScale>
        </View>

        <AppHeader title={space?.name ?? 'Space'} subtitle={building?.name ?? 'Reviews'} />

        {space ? (
          <View style={styles.section}>
            <View style={styles.summaryCard}>
              <View style={styles.summaryRow}>
                <StarRating value={summary.average} readOnly size={18} />
                <Text style={styles.summaryText}>{summaryLabel(summary)}</Text>
              </View>
              <Text style={styles.summaryMeta}>
                Now: {space.crowdRating}% full · {NoiseLabels[space.currentNoiseLevel]}
              </Text>
              <PressableScale
                style={styles.rateButton}
                onPress={() => router.push({ pathname: '/ratings', params: { spaceId: String(space.id) } })}
                accessibilityRole="button"
                accessibilityLabel={`Rate ${space.name}`}>
                <Ionicons name="star-outline" size={16} color={Colors.white} />
                <Text style={styles.rateButtonText}>Rate this space</Text>
              </PressableScale>
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Reviews</Text>
          {reviews.map((rating) => (
            <ReviewCard
              key={rating.id}
              rating={rating}
              author={ratingAuthorLabel(rating, { currentUserId: account?.id, findUser: getUserById })}
              minutesAgo={Math.max(0, Math.floor((now - new Date(rating.createdAt).getTime()) / 60000))}
              onVote={account ? (vote) => voteOnRating(rating.id, vote) : undefined}
              onOpenComments={() => setOpenRatingId(rating.id)}
            />
          ))}
          {reviews.length === 0 ? (
            <Text style={styles.emptyText}>No reviews yet. Be the first to rate this space.</Text>
          ) : null}
        </View>
      </ScrollView>
      <RatingSheetHost ratingId={openRatingId} onClose={() => setOpenRatingId(null)}
        showSeeAllReviews={false}
      />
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
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    alignSelf: 'flex-start',
  },
  backText: {
    fontFamily: Typography.semiBold,
    fontSize: 14,
    color: Colors.maroon,
  },
  summaryCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    gap: 10,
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
  summaryMeta: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  rateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.maroon,
    borderRadius: 12,
    paddingVertical: 10,
  },
  rateButtonText: {
    fontFamily: Typography.semiBold,
    fontSize: 14,
    color: Colors.white,
  },
  sectionTitle: {
    fontFamily: Typography.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  emptyText: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingVertical: 12,
  },
});

import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { PressableScale } from '@/components/pressable-scale';
import { ReviewCard } from '@/components/review-card';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import type { Rating } from '@/types';

interface RatingDetailSheetProps {
  /** The rating to show; the sheet is hidden while this is null. */
  rating: Rating | null;
  /** "Hekman Library 5th Floor · Hekman Library" */
  placeName: string;
  author: string;
  minutesAgo: number;
  onClose: () => void;
  /** Opens the space's page with all of its reviews. */
  onSeeAllReviews: () => void;
  /** Upvotes the rating, or removes your upvote. Hidden when omitted. */
  onUpvote?: () => void;
}

/**
 * The pop-up that opens when a rating in Home's live feed is tapped: the
 * whole rating, plus a link to every review of that space.
 */
export function RatingDetailSheet({
  rating,
  placeName,
  author,
  minutesAgo,
  onClose,
  onSeeAllReviews,
  onUpvote,
}: RatingDetailSheetProps) {
  return (
    <BottomSheet visible={rating !== null} onClose={onClose} title="Rating">
      {rating ? (
        <View style={styles.body}>
          <Text style={styles.place}>{placeName}</Text>
          <ReviewCard rating={rating} author={author} minutesAgo={minutesAgo} onUpvote={onUpvote} />
          <PressableScale
            style={styles.link}
            onPress={onSeeAllReviews}
            accessibilityRole="button"
            accessibilityLabel={`See all reviews for ${placeName}`}>
            <Text style={styles.linkText}>See all reviews for this space</Text>
            <Ionicons name="chevron-forward" size={16} color={Colors.maroon} />
          </PressableScale>
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: 12,
  },
  place: {
    fontFamily: Typography.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.maroon,
    borderRadius: 12,
    paddingVertical: 10,
  },
  linkText: {
    fontFamily: Typography.semiBold,
    fontSize: 14,
    color: Colors.maroon,
  },
});

import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { StarRating } from '@/components/star-rating';
import { Colors, NoiseLabels } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { formatMinutesAgo } from '@/utils/format';
import { visitLabel } from '@/utils/rating-time';
import type { Rating } from '@/types';

interface ReviewCardProps {
  rating: Rating;
  /** Who wrote it: "Noah D.", "You" or "Anonymous user" (see ratingAuthorLabel). */
  author: string;
  /** Minutes since it was posted. */
  minutesAgo: number;
  /** Outlines the card, e.g. for the rating opened from the live feed. */
  highlighted?: boolean;
  /**
   * Upvotes the rating, or removes your upvote if you already gave one. When
   * omitted (e.g. nobody is logged in), the Helpful button is hidden.
   */
  onUpvote?: () => void;
}

/**
 * One student's rating, read-only: who wrote it and when, the stars, how
 * busy and how loud it was, and their note. Used on a space's reviews page
 * and in the pop-up opened from Home's live feed.
 */
export function ReviewCard({ rating, author, minutesAgo, highlighted, onUpvote }: ReviewCardProps) {
  const note = rating.description?.trim();
  const title = rating.title?.trim();
  // "For 9:30 AM" when the student rated an earlier time than they posted.
  const visit = visitLabel(rating);
  return (
    <View style={[styles.card, highlighted && styles.highlighted]} testID={`review-${rating.id}`}>
      <View style={styles.header}>
        <Text style={styles.author}>{author}</Text>
        <Text style={styles.time}>{`${formatMinutesAgo(minutesAgo)}${rating.editedAt ? ' · Edited' : ''}`}</Text>
      </View>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      <StarRating value={rating.numStars} readOnly size={16} />
      <Text style={styles.meta}>
        {visit ? `${visit} · ` : ''}
        {rating.crowdRating}% full · {NoiseLabels[rating.perceivedNoise]}
      </Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {onUpvote ? (
        <PressableScale
          style={[styles.helpfulButton, rating.hasUpvoted && styles.helpfulButtonActive]}
          onPress={onUpvote}
          accessibilityRole="button"
          accessibilityLabel={
            rating.hasUpvoted ? 'Remove your upvote from this rating' : 'Upvote this rating'
          }
          accessibilityState={{ selected: Boolean(rating.hasUpvoted) }}>
          <Ionicons name={rating.hasUpvoted ? 'thumbs-up' : 'thumbs-up-outline'} size={14} color={Colors.maroon} />
          <Text style={styles.helpfulText}>Helpful ({rating.numUpvotes})</Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 6,
  },
  highlighted: {
    borderColor: Colors.maroon,
    borderWidth: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  author: {
    fontFamily: Typography.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  title: {
    fontFamily: Typography.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  time: {
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.textMuted,
  },
  meta: {
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  note: {
    fontFamily: Typography.medium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  helpfulButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: Colors.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 2,
  },
  helpfulButtonActive: {
    borderWidth: 1,
    borderColor: Colors.maroon,
  },
  helpfulText: {
    fontFamily: Typography.semiBold,
    fontSize: 12,
    color: Colors.maroon,
  },
});

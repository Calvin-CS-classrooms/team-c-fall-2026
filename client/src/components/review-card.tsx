import { StyleSheet, Text, View } from 'react-native';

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
}

/**
 * One student's rating, read-only: who wrote it and when, the stars, how
 * busy and how loud it was, and their note. Used on a space's reviews page
 * and in the pop-up opened from Home's live feed.
 */
export function ReviewCard({ rating, author, minutesAgo, highlighted }: ReviewCardProps) {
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
});

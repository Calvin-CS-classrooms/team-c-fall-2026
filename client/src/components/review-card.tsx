import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { StarRating } from '@/components/star-rating';
import { VoteButtons } from '@/components/vote-buttons';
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
   * Likes (1) or dislikes (-1) the rating; the same vote again removes it.
   * When omitted (e.g. nobody is logged in), the counts show but can't be tapped.
   */
  onVote?: (vote: 1 | -1) => void;
  /** Opens the rating's comments. The comments button is hidden when omitted. */
  onOpenComments?: () => void;
}

/**
 * One student's rating, read-only: who wrote it and when, the stars, how
 * busy and how loud it was, and their note. Used on a space's reviews page
 * and in the pop-up opened from Home's live feed.
 */
export function ReviewCard({ rating, author, minutesAgo, highlighted, onVote, onOpenComments }: ReviewCardProps) {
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
      <View style={styles.footer}>
        <VoteButtons
          likes={rating.numUpvotes}
          dislikes={rating.numDownvotes ?? 0}
          myVote={rating.myVote}
          onVote={onVote}
          subject="this rating"
        />
        {onOpenComments ? (
          <PressableScale
            style={styles.commentsButton}
            onPress={onOpenComments}
            accessibilityRole="button"
            accessibilityLabel={`Comments on this rating, ${rating.numComments ?? 0}`}>
            <Ionicons name="chatbubble-outline" size={14} color={Colors.maroon} />
            <Text style={styles.commentsText}>{`${rating.numComments ?? 0}`}</Text>
          </PressableScale>
        ) : null}
      </View>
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
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  commentsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  commentsText: {
    fontFamily: Typography.semiBold,
    fontSize: 12,
    color: Colors.maroon,
  },
});

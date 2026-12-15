import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { PressableScale } from '@/components/pressable-scale';
import { RatingComments } from '@/components/rating-comments';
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
  /** Opens the space's page with all of its reviews. The link is hidden when omitted. */
  onSeeAllReviews?: () => void;
  /** Likes (1) or dislikes (-1) the rating. Read-only when omitted. */
  onVote?: (vote: 1 | -1) => void;
  /** Whether a student is logged in, so they can comment and vote on comments. */
  canComment?: boolean;
  /** Starts "Post anonymously" on, e.g. when Anonymous Mode is on. */
  anonymousByDefault?: boolean;
  /** Called with the rating's new comment count. */
  onCommentCountChange?: (count: number) => void;
  /** Only for your own ratings: asks, then deletes it. The button is hidden when omitted. */
  onDelete?: () => void;
}

/**
 * The pop-up that opens when a rating is tapped (Home's live feed) or its
 * comments button is pressed: the whole rating with like and dislike buttons,
 * its comments, and a link to every review of that space.
 */
export function RatingDetailSheet({
  rating,
  placeName,
  author,
  minutesAgo,
  onClose,
  onSeeAllReviews,
  onVote,
  onDelete,
  canComment = false,
  anonymousByDefault,
  onCommentCountChange,
}: RatingDetailSheetProps) {
  return (
    <BottomSheet visible={rating !== null} onClose={onClose} title="Rating">
      {rating ? (
        <View style={styles.body}>
          <Text style={styles.place}>{placeName}</Text>
          <ReviewCard rating={rating} author={author} minutesAgo={minutesAgo} onVote={onVote} />
          {onDelete ? (
            <PressableScale
              style={styles.delete}
              onPress={onDelete}
              accessibilityRole="button"
              accessibilityLabel="Delete your rating">
              <Ionicons name="trash-outline" size={16} color={Colors.danger} />
              <Text style={styles.deleteText}>Delete your rating</Text>
            </PressableScale>
          ) : null}
          <RatingComments
            key={rating.id}
            ratingId={rating.id}
            canComment={canComment}
            anonymousByDefault={anonymousByDefault}
            onCountChange={onCommentCountChange}
          />
          {onSeeAllReviews ? (
            <PressableScale
              style={styles.link}
              onPress={onSeeAllReviews}
              accessibilityRole="button"
              accessibilityLabel={`See all reviews for ${placeName}`}>
              <Text style={styles.linkText}>See all reviews for this space</Text>
              <Ionicons name="chevron-forward" size={16} color={Colors.maroon} />
            </PressableScale>
          ) : null}
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: 16,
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
  delete: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.danger,
    borderRadius: 12,
    paddingVertical: 10,
  },
  deleteText: {
    fontFamily: Typography.semiBold,
    fontSize: 14,
    color: Colors.danger,
  },
  linkText: {
    fontFamily: Typography.semiBold,
    fontSize: 14,
    color: Colors.maroon,
  },
});

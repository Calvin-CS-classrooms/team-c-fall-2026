import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, NoiseLabels } from '@/constants/colors';
import { EditRatingSheet } from '@/components/edit-rating-sheet';
import { PressableScale } from '@/components/pressable-scale';
import { StarRating } from '@/components/star-rating';
import { VoteButtons } from '@/components/vote-buttons';
import { Typography } from '@/constants/typography';
import { confirmAction } from '@/utils/confirm';
import { formatMinutesAgo } from '@/utils/format';
import type { Rating, RatingChanges } from '@/types';

// Stable "now" used to compute relative timestamps without calling the
// impure Date.now() during render.
const NOW = Date.now();

interface RatingHistoryRowProps {
  rating: Rating;
  name: string;
  /** Likes (1) or dislikes (-1) the rating; the same vote again removes it. */
  onVote: (vote: 1 | -1) => void;
  /** Opens the rating's comments. Hidden when omitted. */
  onOpenComments?: () => void;
  /** Only provided for ratings the current user owns. */
  onDelete?: () => void;
  /** Only provided for ratings the current user owns: save an edit. */
  onEdit?: (changes: RatingChanges) => void;
}

export function confirmDeleteRating(rating: Rating, name: string, onDelete: () => void) {
  confirmAction({
    title: 'Delete this rating?',
    message: `Your rating for ${name} will be permanently removed.`,
    confirmLabel: 'Delete',
    onConfirm: onDelete,
  });
}

/**
 * A single rating in the user's rating history on the ratings screen.
 * Shows the space, star rating, optional description, crowd/noise/age
 * metadata, plus like, dislike and comment buttons, and delete. On your own
 * ratings, Edit opens the rating form filled in with this rating, to change
 * anything but the space (including whether your name is shown).
 *
 * @param rating - The rating to display.
 * @param name - The resolved name of the rated space's location.
 * @param onVote - Called with 1 or -1 when like or dislike is tapped.
 * @param onOpenComments - Opens the rating's comments.
 * @param onDelete - Called when the delete button is tapped.
 * @param onEdit - Called with the changed fields when an edit is saved.
 */
export function RatingHistoryRow({ rating, name, onVote, onOpenComments, onDelete, onEdit }: RatingHistoryRowProps) {
  // Whether the edit sheet is open.
  const [editing, setEditing] = useState(false);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.location}>{name}</Text>
        {onEdit ? (
          <PressableScale
            onPress={() => setEditing(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Edit rating for ${name}`}
            style={styles.editButton}>
            <Ionicons name="create-outline" size={18} color={Colors.maroon} />
          </PressableScale>
        ) : null}
        {/* Delete button, only shown on the user's own ratings; hitSlop enlarges its tap target. */}
        {onDelete ? (
          <PressableScale
            onPress={() => confirmDeleteRating(rating, name, onDelete)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Delete rating for ${name}`}>
            <Ionicons name="trash-outline" size={18} color={Colors.danger} />
          </PressableScale>
        ) : null}
      </View>

      {rating.isAnonymous ? (
        <View style={styles.anonymousTag}>
          <Ionicons name="eye-off-outline" size={12} color={Colors.textSecondary} />
          <Text style={styles.anonymousText}>Posted anonymously</Text>
        </View>
      ) : onEdit ? (
        <View style={styles.anonymousTag}>
          <Ionicons name="person-outline" size={12} color={Colors.textSecondary} />
          <Text style={styles.anonymousText}>Your name is shown</Text>
        </View>
      ) : null}

      {/* Mounted only while open, so each edit starts from the rating's current values. */}
      {editing && onEdit ? (
        <EditRatingSheet rating={rating} visible onClose={() => setEditing(false)} onSave={onEdit} />
      ) : null}

      <StarRating value={rating.numStars} readOnly size={16} />

      {/* Description is optional, so only render it when present. */}
      {rating.description ? <Text style={styles.comment}>{rating.description}</Text> : null}

      <View style={styles.metaRow}>
        <Text style={styles.meta}>{rating.crowdRating}% busy</Text>
        <Text style={styles.meta}>· {NoiseLabels[rating.perceivedNoise]}</Text>
        <Text style={styles.meta}>· {formatMinutesAgo(Math.floor((NOW - new Date(rating.createdAt).getTime()) / 60000))}</Text>
        {rating.editedAt ? <Text style={styles.meta}>· Edited</Text> : null}
      </View>

      <View style={styles.footer}>
        <VoteButtons
          likes={rating.numUpvotes}
          dislikes={rating.numDownvotes ?? 0}
          myVote={rating.myVote}
          onVote={onVote}
          subject={`the rating for ${name}`}
        />
        {onOpenComments ? (
          <PressableScale
            style={styles.commentsButton}
            onPress={onOpenComments}
            accessibilityRole="button"
            accessibilityLabel={`Comments on the rating for ${name}, ${rating.numComments ?? 0}`}>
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
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 8,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  editButton: {
    marginLeft: 'auto',
    marginRight: 14,
  },
  anonymousTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  anonymousText: {
    fontFamily: Typography.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  location: {
    flex: 1,
    fontFamily: Typography.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  comment: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 4,
  },
  meta: {
    fontFamily: Typography.medium,
    fontSize: 11,
    color: Colors.textMuted,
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

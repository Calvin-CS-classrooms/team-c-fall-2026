import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors, NoiseLabels } from '@/constants/colors';
import { PressableScale } from '@/components/pressable-scale';
import { StarRating } from '@/components/star-rating';
import { ToggleSwitch } from '@/components/toggle-switch';
import { Typography } from '@/constants/typography';
import { confirmAction } from '@/utils/confirm';
import { formatMinutesAgo } from '@/utils/format';
import type { Rating } from '@/types';

// Stable "now" used to compute relative timestamps without calling the
// impure Date.now() during render.
const NOW = Date.now();

interface RatingHistoryRowProps {
  rating: Rating;
  name: string;
  onMarkHelpful: () => void;
  /** Only provided for ratings the current user owns. */
  onDelete?: () => void;
  /** Only provided for ratings the current user owns: show or hide their name. */
  onSetAnonymous?: (isAnonymous: boolean) => void;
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
 * metadata, plus buttons to mark the rating helpful or delete it. On your own
 * ratings, Edit opens a Post anonymously switch so you can hide or show your name.
 *
 * @param rating - The rating to display.
 * @param name - The resolved name of the rated space's location.
 * @param onMarkHelpful - Called when the "Helpful" button is tapped.
 * @param onDelete - Called when the delete button is tapped.
 * @param onSetAnonymous - Called with the new choice when Post anonymously is toggled.
 */
export function RatingHistoryRow({ rating, name, onMarkHelpful, onDelete, onSetAnonymous }: RatingHistoryRowProps) {
  // Whether the edit panel (Post anonymously switch) is open.
  const [editing, setEditing] = useState(false);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.location}>{name}</Text>
        {onSetAnonymous ? (
          <PressableScale
            onPress={() => setEditing((value) => !value)}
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
      ) : onSetAnonymous ? (
        <View style={styles.anonymousTag}>
          <Ionicons name="person-outline" size={12} color={Colors.textSecondary} />
          <Text style={styles.anonymousText}>Your name is shown</Text>
        </View>
      ) : null}

      {editing && onSetAnonymous ? (
        <View style={styles.editPanel}>
          <View style={styles.editRow}>
            <View style={styles.editText}>
              <Text style={styles.editTitle}>Post anonymously</Text>
              <Text style={styles.editSubtitle}>Hide your name on this rating</Text>
            </View>
            <ToggleSwitch
              value={Boolean(rating.isAnonymous)}
              onValueChange={onSetAnonymous}
              accessibilityLabel="Post anonymously"
            />
          </View>
          <PressableScale
            onPress={() => setEditing(false)}
            accessibilityRole="button"
            accessibilityLabel="Done editing"
            style={styles.doneButton}>
            <Text style={styles.doneText}>Done</Text>
          </PressableScale>
        </View>
      ) : null}

      <StarRating value={rating.numStars} readOnly size={16} />

      {/* Description is optional, so only render it when present. */}
      {rating.description ? <Text style={styles.comment}>{rating.description}</Text> : null}

      <View style={styles.metaRow}>
        <Text style={styles.meta}>{rating.crowdRating}% busy</Text>
        <Text style={styles.meta}>· {NoiseLabels[rating.perceivedNoise]}</Text>
        <Text style={styles.meta}>· {formatMinutesAgo(Math.floor((NOW - new Date(rating.createdAt).getTime()) / 60000))}</Text>
      </View>

      <PressableScale style={styles.helpfulButton} onPress={onMarkHelpful}>
        <Ionicons name="thumbs-up-outline" size={14} color={Colors.maroon} />
        <Text style={styles.helpfulText}>Helpful ({rating.numUpvotes})</Text>
      </PressableScale>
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
  editPanel: {
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: Colors.surfaceAlt,
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  editText: {
    flex: 1,
  },
  editTitle: {
    fontFamily: Typography.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  editSubtitle: {
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  doneButton: {
    alignSelf: 'flex-end',
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  doneText: {
    fontFamily: Typography.bold,
    fontSize: 13,
    color: Colors.maroon,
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
  helpfulButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: Colors.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginTop: 4,
  },
  helpfulText: {
    fontFamily: Typography.semiBold,
    fontSize: 12,
    color: Colors.maroon,
  },
});

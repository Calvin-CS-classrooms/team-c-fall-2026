import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';

import { Chip } from '@/components/chip';
import { PressableScale } from '@/components/pressable-scale';
import { VoteButtons } from '@/components/vote-buttons';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { useNow } from '@/hooks/use-now';
import { deleteComment, fetchComments, postComment, setCommentVote, updateComment } from '@/services/campus-api';
import type { RatingComment, Vote } from '@/types';
import { confirmAction } from '@/utils/confirm';
import { formatMinutesAgo } from '@/utils/format';

export const MAX_COMMENT_LENGTH = 500;

interface RatingCommentsProps {
  ratingId: number;
  /** Whether a student is logged in; only they can comment and vote. */
  canComment: boolean;
  /** Starts the "Post anonymously" switch on, e.g. when Anonymous Mode is on. */
  anonymousByDefault?: boolean;
  /** Called with the new number of comments after one is added or deleted. */
  onCountChange?: (count: number) => void;
}

/** "You", "You (anonymous)", "Noah D." or "Anonymous". */
export function commentAuthor(comment: RatingComment): string {
  if (comment.isMine) return comment.isAnonymous ? 'You (anonymous)' : 'You';
  return comment.authorName ?? 'Anonymous';
}

/** Applies a like or dislike to a comment's counts: the same vote again removes it. */
export function applyCommentVote(comment: RatingComment, vote: 1 | -1): RatingComment {
  const next: Vote = comment.myVote === vote ? 0 : vote;
  const up = (value: Vote) => (value === 1 ? 1 : 0);
  const down = (value: Vote) => (value === -1 ? 1 : 0);
  return {
    ...comment,
    myVote: next,
    numUpvotes: Math.max(0, comment.numUpvotes - up(comment.myVote) + up(next)),
    numDownvotes: Math.max(0, comment.numDownvotes - down(comment.myVote) + down(next)),
  };
}

/**
 * The comments under a rating, in the rating pop-up: each with its author,
 * when it was posted, like and dislike buttons, and Edit and Delete on your
 * own. Below them, a box to add a comment, optionally anonymously.
 */
export function RatingComments({
  ratingId,
  canComment,
  anonymousByDefault = false,
  onCountChange,
}: RatingCommentsProps) {
  const now = useNow();
  const [comments, setComments] = useState<RatingComment[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [anonymous, setAnonymous] = useState(anonymousByDefault);
  const [posting, setPosting] = useState(false);
  // The comment being edited, with its new text.
  const [editing, setEditing] = useState<{ id: number; body: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchComments(ratingId)
      .then((loaded) => {
        if (!cancelled) setComments(loaded);
      })
      .catch((reason) => {
        console.warn('Failed to load comments:', reason);
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [ratingId]);

  const replace = (updated: RatingComment) =>
    setComments((prev) => prev?.map((comment) => (comment.id === updated.id ? updated : comment)) ?? prev);

  const post = async () => {
    const body = draft.trim();
    if (!body || posting) return;
    setPosting(true);
    setError(null);
    try {
      const saved = await postComment(ratingId, body, anonymous);
      const next = [...(comments ?? []), saved];
      setComments(next);
      onCountChange?.(next.length);
      setDraft('');
    } catch (reason) {
      console.warn('Failed to post comment:', reason);
      setError('Your comment could not be posted. Please try again.');
    } finally {
      setPosting(false);
    }
  };

  const vote = (comment: RatingComment, value: 1 | -1) => {
    const optimistic = applyCommentVote(comment, value);
    replace(optimistic);
    setCommentVote(comment.id, optimistic.myVote)
      .then(replace)
      .catch((reason) => {
        console.warn('Failed to vote on comment:', reason);
        replace(comment);
        setError('Your vote could not be saved. Please try again.');
      });
  };

  const saveEdit = async () => {
    if (!editing) return;
    const body = editing.body.trim();
    if (!body) return;
    setError(null);
    try {
      replace(await updateComment(editing.id, { body }));
      setEditing(null);
    } catch (reason) {
      console.warn('Failed to edit comment:', reason);
      setError('Your comment could not be changed. Please try again.');
    }
  };

  const remove = (comment: RatingComment) =>
    confirmAction({
      title: 'Delete this comment?',
      message: 'Your comment will be removed from this rating.',
      confirmLabel: 'Delete',
      onConfirm: async () => {
        setError(null);
        try {
          await deleteComment(comment.id);
          const next = (comments ?? []).filter((item) => item.id !== comment.id);
          setComments(next);
          onCountChange?.(next.length);
        } catch (reason) {
          console.warn('Failed to delete comment:', reason);
          setError('Your comment could not be deleted. Please try again.');
        }
      },
    });

  const toggleAnonymous = async (comment: RatingComment) => {
    try {
      replace(await updateComment(comment.id, { isAnonymous: !comment.isAnonymous }));
    } catch (reason) {
      console.warn('Failed to change comment anonymity:', reason);
      setError('Your comment could not be changed. Please try again.');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>{`Comments${comments ? ` (${comments.length})` : ''}`}</Text>

      {loadError ? (
        <Text style={styles.muted}>Comments can&apos;t be loaded right now.</Text>
      ) : comments === null ? (
        <ActivityIndicator color={Colors.maroon} size="small" />
      ) : comments.length === 0 ? (
        <Text style={styles.muted}>No comments yet. Be the first to reply.</Text>
      ) : (
        comments.map((comment) => {
          const minutesAgo = Math.max(0, Math.floor((now.getTime() - new Date(comment.createdAt).getTime()) / 60000));
          const isEditing = editing?.id === comment.id;
          return (
            <View key={comment.id} style={styles.comment} testID={`comment-${comment.id}`}>
              <View style={styles.commentHeader}>
                <Text style={styles.author}>{commentAuthor(comment)}</Text>
                <Text
                  style={styles.time}>{`${formatMinutesAgo(minutesAgo)}${comment.editedAt ? ' · Edited' : ''}`}</Text>
              </View>
              {isEditing ? (
                <>
                  <TextInput
                    value={editing.body}
                    onChangeText={(body) => setEditing({ id: comment.id, body })}
                    multiline
                    maxLength={MAX_COMMENT_LENGTH}
                    style={styles.input}
                    accessibilityLabel="Edit your comment"
                  />
                  <View style={styles.actions}>
                    <Chip label="Cancel" onPress={() => setEditing(null)} />
                    <Chip label="Save" icon="checkmark" selected onPress={saveEdit} disabled={!editing.body.trim()} />
                  </View>
                </>
              ) : (
                <Text style={styles.body}>{comment.body}</Text>
              )}
              {!isEditing ? (
                <View style={styles.commentFooter}>
                  <VoteButtons
                    compact
                    likes={comment.numUpvotes}
                    dislikes={comment.numDownvotes}
                    myVote={comment.myVote}
                    onVote={canComment ? (value) => vote(comment, value) : undefined}
                    subject={comment.isMine ? 'your comment' : `the comment by ${commentAuthor(comment)}`}
                  />
                  {comment.isMine ? (
                    <View style={styles.ownActions}>
                      <PressableScale
                        onPress={() => toggleAnonymous(comment)}
                        hitSlop={6}
                        accessibilityRole="button"
                        accessibilityLabel={
                          comment.isAnonymous ? 'Show your name on this comment' : 'Make this comment anonymous'
                        }>
                        <Ionicons
                          name={comment.isAnonymous ? 'eye-off' : 'eye-outline'}
                          size={16}
                          color={Colors.textSecondary}
                        />
                      </PressableScale>
                      <PressableScale
                        onPress={() => setEditing({ id: comment.id, body: comment.body })}
                        hitSlop={6}
                        accessibilityRole="button"
                        accessibilityLabel="Edit your comment">
                        <Ionicons name="pencil" size={16} color={Colors.textSecondary} />
                      </PressableScale>
                      <PressableScale
                        onPress={() => remove(comment)}
                        hitSlop={6}
                        accessibilityRole="button"
                        accessibilityLabel="Delete your comment">
                        <Ionicons name="trash-outline" size={16} color={Colors.danger} />
                      </PressableScale>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })
      )}

      {canComment && !loadError ? (
        <View style={styles.compose}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Add a comment…"
            placeholderTextColor={Colors.textMuted}
            multiline
            maxLength={MAX_COMMENT_LENGTH}
            style={styles.input}
            accessibilityLabel="Add a comment"
          />
          <View style={styles.actions}>
            <Chip
              label="Post anonymously"
              icon={anonymous ? 'eye-off' : 'eye-outline'}
              selected={anonymous}
              onPress={() => setAnonymous((value) => !value)}
            />
            <PressableScale
              onPress={post}
              disabled={!draft.trim() || posting}
              accessibilityRole="button"
              accessibilityLabel="Post comment"
              style={[styles.postButton, (!draft.trim() || posting) && styles.postDisabled]}>
              <Ionicons name="send" size={14} color={Colors.white} />
              <Text style={styles.postText}>Post</Text>
            </PressableScale>
          </View>
        </View>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  heading: {
    fontFamily: Typography.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  muted: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textMuted,
  },
  comment: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
    gap: 6,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  author: {
    fontFamily: Typography.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  time: {
    fontFamily: Typography.medium,
    fontSize: 11,
    color: Colors.textMuted,
  },
  body: {
    fontFamily: Typography.medium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  commentFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ownActions: {
    flexDirection: 'row',
    gap: 14,
  },
  compose: {
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    fontFamily: Typography.medium,
    fontSize: 14,
    color: Colors.textPrimary,
    backgroundColor: Colors.surface,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  postButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.maroon,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
  },
  postDisabled: {
    opacity: 0.5,
  },
  postText: {
    fontFamily: Typography.semiBold,
    fontSize: 13,
    color: Colors.white,
  },
  error: {
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.danger,
  },
});

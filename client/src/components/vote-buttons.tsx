import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import type { Vote } from '@/types';

interface VoteButtonsProps {
  likes: number;
  dislikes: number;
  /** How the signed-in student voted: 1 liked, -1 disliked, 0 not voted. */
  myVote?: Vote;
  /** Called with 1 (like) or -1 (dislike). Hidden-tap (read-only) when omitted. */
  onVote?: (vote: 1 | -1) => void;
  /** What is being voted on, for screen readers: "this rating", "Noah's comment". */
  subject: string;
  /** Smaller buttons, e.g. for comments. */
  compact?: boolean;
}

/**
 * 👍 12  👎 2: like and dislike buttons with their counts. Tapping your vote
 * again removes it; tapping the other one switches it.
 */
export function VoteButtons({ likes, dislikes, myVote = 0, onVote, subject, compact }: VoteButtonsProps) {
  const button = (vote: 1 | -1, count: number) => {
    const selected = myVote === vote;
    const liked = vote === 1;
    const icon = liked
      ? selected
        ? 'thumbs-up'
        : 'thumbs-up-outline'
      : selected
        ? 'thumbs-down'
        : 'thumbs-down-outline';
    const label = `${selected ? 'Remove your ' : ''}${liked ? 'like' : 'dislike'}${selected ? ' from' : ''} ${subject}`;
    return (
      <PressableScale
        key={vote}
        disabled={!onVote}
        onPress={() => onVote?.(vote)}
        accessibilityRole="button"
        accessibilityLabel={`${label[0].toUpperCase()}${label.slice(1)}, ${count} ${liked ? 'likes' : 'dislikes'}`}
        accessibilityState={{ selected, disabled: !onVote }}
        style={[styles.button, compact && styles.compact, selected && (liked ? styles.liked : styles.disliked)]}>
        <Ionicons
          name={icon}
          size={compact ? 12 : 14}
          color={selected ? Colors.white : liked ? Colors.maroon : Colors.textSecondary}
        />
        <Text style={[styles.count, compact && styles.countCompact, selected && styles.countSelected]}>{count}</Text>
      </PressableScale>
    );
  };

  return (
    <View style={styles.row}>
      {button(1, likes)}
      {button(-1, dislikes)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 8,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  compact: {
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  liked: {
    backgroundColor: Colors.maroon,
  },
  disliked: {
    backgroundColor: Colors.textSecondary,
  },
  count: {
    fontFamily: Typography.semiBold,
    fontSize: 12,
    color: Colors.textPrimary,
  },
  countCompact: {
    fontSize: 11,
  },
  countSelected: {
    color: Colors.white,
  },
});

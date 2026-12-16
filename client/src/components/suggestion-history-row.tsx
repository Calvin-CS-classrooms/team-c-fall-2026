import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { confirmAction } from '@/utils/confirm';
import type { SpotSuggestion } from '@/types';

/** Asks before deleting one of your suggestions. */
export function confirmDeleteSuggestion(suggestion: SpotSuggestion, onDelete: () => void) {
  confirmAction({
    title: 'Delete this suggestion?',
    message: `Your suggestion "${suggestion.name}" and its votes will be permanently removed.`,
    confirmLabel: 'Delete',
    onConfirm: onDelete,
  });
}

/** The trash button on your own suggestion. It asks before deleting. */
export function DeleteSuggestionButton({ suggestion, onDelete }: { suggestion: SpotSuggestion; onDelete: () => void }) {
  return (
    <PressableScale
      onPress={() => confirmDeleteSuggestion(suggestion, onDelete)}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={`Delete your suggestion ${suggestion.name}`}>
      <Ionicons name="trash-outline" size={18} color={Colors.danger} />
    </PressableScale>
  );
}

interface SuggestionHistoryRowProps {
  suggestion: SpotSuggestion;
  /** The building the space was suggested for. */
  buildingName: string;
  onDelete: () => void;
}

/**
 * One of your suggestions on the profile: the space name, its building, when
 * you suggested it and its votes, with a delete button.
 */
export function SuggestionHistoryRow({ suggestion, buildingName, onDelete }: SuggestionHistoryRowProps) {
  const date = new Date(suggestion.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const votes = `${suggestion.numUpvotes} ${suggestion.numUpvotes === 1 ? 'vote' : 'votes'}`;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.name}>{suggestion.name}</Text>
        <DeleteSuggestionButton suggestion={suggestion} onDelete={onDelete} />
      </View>
      {suggestion.description ? <Text style={styles.description}>{suggestion.description}</Text> : null}
      <Text style={styles.meta}>{`${buildingName} · ${date} · ${votes}`}</Text>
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
    gap: 6,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    flex: 1,
    fontFamily: Typography.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  description: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  meta: {
    fontFamily: Typography.medium,
    fontSize: 11,
    color: Colors.textMuted,
  },
});

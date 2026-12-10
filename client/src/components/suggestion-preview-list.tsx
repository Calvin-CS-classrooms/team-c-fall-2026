import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/chip';
import { PressableScale } from '@/components/pressable-scale';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import type { Location, SpotSuggestion, SuggestionVote, User } from '@/types';
import { formatMinutesAgo } from '@/utils/format';

/** How many suggestions Home shows. */
export const HOME_SUGGESTION_COUNT = 3;

const STATUS_LABELS: Record<SpotSuggestion['status'], string> = {
  processed: 'New',
  beingTested: 'Being tested',
  approved: 'Approved',
  rejected: 'Not added',
};

/** The newest suggestions, leaving out ones the team turned down. */
export function newestSuggestions(suggestions: SpotSuggestion[], count = HOME_SUGGESTION_COUNT): SpotSuggestion[] {
  return [...suggestions]
    .filter((suggestion) => suggestion.status !== 'rejected')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, count);
}

interface SuggestionPreviewListProps {
  suggestions: SpotSuggestion[];
  locations: Location[];
  account: User | null;
  votes: SuggestionVote[];
  now: number;
  onVote: (id: number, vote: 1 | -1) => void;
  onSeeAll: () => void;
}

/**
 * Home's "New spot suggestions": the newest places students suggested, with
 * where they are, how long ago, their votes and Helpful / Not helpful buttons,
 * and a link to the Suggestions tab.
 */
export function SuggestionPreviewList({
  suggestions,
  locations,
  account,
  votes,
  now,
  onVote,
  onSeeAll,
}: SuggestionPreviewListProps) {
  const newest = newestSuggestions(suggestions);

  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <View style={styles.headingText}>
          <Text style={styles.title}>New Spot Suggestions</Text>
          <Text style={styles.caption}>Places students want added. Vote on the ones you know.</Text>
        </View>
        <PressableScale
          onPress={onSeeAll}
          hitSlop={8}
          accessibilityRole="link"
          accessibilityLabel="See all suggestions">
          <Text style={styles.seeAll}>See all</Text>
        </PressableScale>
      </View>

      {newest.length === 0 ? (
        <Text style={styles.empty}>No suggestions yet. Suggest a spot from the Suggestions tab.</Text>
      ) : (
        newest.map((suggestion) => {
          const building = locations.find((location) => location.id === suggestion.locationId)?.name;
          const minutesAgo = Math.max(0, Math.floor((now - new Date(suggestion.createdAt).getTime()) / 60000));
          const isOwn = account?.id === suggestion.userId;
          const myVote = account
            ? votes.find((vote) => vote.suggestionId === suggestion.id && vote.userId === account.id)?.vote
            : undefined;
          return (
            <View key={suggestion.id} style={styles.card} testID={`home-suggestion-${suggestion.id}`}>
              <View style={styles.cardHeader}>
                <Ionicons name="bulb-outline" size={16} color={Colors.gold} />
                <Text style={styles.name}>{suggestion.name}</Text>
                <View style={styles.status}>
                  <Text style={styles.statusText}>{STATUS_LABELS[suggestion.status]}</Text>
                </View>
              </View>
              <Text style={styles.meta}>
                {[building, formatMinutesAgo(minutesAgo), `${suggestion.numUpvotes} votes`].filter(Boolean).join(' · ')}
              </Text>
              {suggestion.description ? (
                <Text style={styles.description} numberOfLines={2}>
                  {suggestion.description}
                </Text>
              ) : null}
              {isOwn ? (
                <Text style={styles.meta}>You suggested this.</Text>
              ) : account ? (
                <View style={styles.votes}>
                  <Chip
                    label="Helpful"
                    icon="thumbs-up-outline"
                    selected={myVote === 1}
                    onPress={() => onVote(suggestion.id, 1)}
                  />
                  <Chip
                    label="Not helpful"
                    icon="thumbs-down-outline"
                    selected={myVote === -1}
                    onPress={() => onVote(suggestion.id, -1)}
                  />
                </View>
              ) : null}
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headingText: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: Typography.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  caption: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  seeAll: {
    fontFamily: Typography.semiBold,
    fontSize: 13,
    color: Colors.maroon,
  },
  empty: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  name: {
    flex: 1,
    fontFamily: Typography.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  status: {
    backgroundColor: Colors.goldSoft,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  statusText: {
    fontFamily: Typography.semiBold,
    fontSize: 11,
    color: Colors.maroonDark,
  },
  meta: {
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  description: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  votes: {
    flexDirection: 'row',
    gap: 8,
  },
});

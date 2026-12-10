import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { PressableScale } from '@/components/pressable-scale';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { FOLLOW_UP_PROMPTS, type SpotAgentResponse, type SpotRecommendation } from '@/services/spot-agent';
import type { Location, Space } from '@/types';
import { shortSpaceName } from '@/utils/explore';

type IconName = ComponentProps<typeof Ionicons>['name'];

interface SpotFinderCardProps {
  /** The answer to show, or null while thinking. */
  response: SpotAgentResponse | null;
  thinking: boolean;
  locations: Location[];
  /** All spaces, for each building's average rating. */
  spaces: Space[];
  onAsk: (question: string) => void;
  onDismiss: () => void;
  onOpenBuilding: (locationId: number) => void;
}

interface BuildingGroup {
  locationId: number;
  name: string;
  rating?: number;
  picks: SpotRecommendation[];
}

/** One section per building, in the order the agent ranked them. */
export function groupByBuilding(
  recommendations: SpotRecommendation[],
  locations: Location[],
  spaces: Space[],
): BuildingGroup[] {
  const groups: BuildingGroup[] = [];
  for (const pick of recommendations) {
    const { locationId } = pick.space;
    let group = groups.find((item) => item.locationId === locationId);
    if (!group) {
      const rated = spaces.filter((space) => space.locationId === locationId && space.overallRating > 0);
      group = {
        locationId,
        name: locations.find((location) => location.id === locationId)?.name ?? pick.space.name,
        rating: rated.length ? rated.reduce((sum, space) => sum + space.overallRating, 0) / rated.length : undefined,
        picks: [],
      };
      groups.push(group);
    }
    group.picks.push(pick);
  }
  return groups;
}

/** An icon for each kind of detail line the agent writes. */
function detailIcon(detail: string): IconName {
  if (/^(Open|Closed)/.test(detail)) return 'time-outline';
  if (/in the last hour/.test(detail)) return 'people-outline';
  if (/^Rated/.test(detail)) return 'star-outline';
  if (detail.startsWith('“')) return 'chatbubble-outline';
  return 'information-circle-outline';
}

/**
 * The Spot Finder's answer on the Home screen: a light card with a maroon
 * header, one section per building (named once) listing the matching spots,
 * and buttons to refine the answer.
 */
export function SpotFinderCard({
  response,
  thinking,
  locations,
  spaces,
  onAsk,
  onDismiss,
  onOpenBuilding,
}: SpotFinderCardProps) {
  const groups = response ? groupByBuilding(response.recommendations, locations, spaces) : [];

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerTitle}>
          <Ionicons name="sparkles" size={14} color={Colors.goldSoft} />
          <Text style={styles.headerText}>Spot Finder · Live campus data</Text>
        </View>
        {response && !thinking ? (
          <PressableScale onPress={onDismiss} hitSlop={8} accessibilityLabel="Dismiss recommendation">
            <Ionicons name="close" size={18} color={Colors.goldSoft} />
          </PressableScale>
        ) : null}
      </View>

      {thinking || !response ? (
        <View style={[styles.body, styles.thinkingRow]}>
          <ActivityIndicator color={Colors.maroon} size="small" />
          <Text style={styles.message}>Finding the best spot for you…</Text>
        </View>
      ) : (
        <View style={styles.body}>
          <Text style={styles.question}>&ldquo;{response.query}&rdquo;</Text>
          <Text style={styles.message}>{response.message}</Text>

          {groups.map((group) => (
            <View key={group.locationId} style={styles.building}>
              <PressableScale
                onPress={() => onOpenBuilding(group.locationId)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${group.name}`}
                style={styles.buildingHeader}>
                <Ionicons name="business-outline" size={16} color={Colors.maroon} />
                <Text style={styles.buildingName}>{group.name}</Text>
                {group.rating !== undefined ? (
                  <View style={styles.ratingPill}>
                    <Ionicons name="star" size={11} color={Colors.gold} />
                    <Text style={styles.ratingText}>{group.rating.toFixed(1)}</Text>
                  </View>
                ) : null}
                <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
              </PressableScale>

              {group.picks.map((pick) => {
                const spotName = shortSpaceName(pick.space.name, group.name);
                return (
                  <View key={pick.space.id} style={styles.spot}>
                    {spotName !== group.name ? <Text style={styles.spotName}>{spotName}</Text> : null}
                    {pick.reasons.map((reason) => (
                      <View key={reason} style={styles.line}>
                        <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
                        <Text style={styles.reason}>{reason}</Text>
                      </View>
                    ))}
                    {pick.missing.length > 0 ? (
                      <View style={styles.line}>
                        <Ionicons name="remove-circle-outline" size={14} color={Colors.textMuted} />
                        <Text style={styles.missing}>{`Missing: ${pick.missing.join(', ')}`}</Text>
                      </View>
                    ) : null}
                    {pick.details.map((detail) => (
                      <View key={detail} style={styles.line}>
                        <Ionicons name={detailIcon(detail)} size={13} color={Colors.textSecondary} />
                        <Text style={styles.detail}>{detail}</Text>
                      </View>
                    ))}
                  </View>
                );
              })}
            </View>
          ))}

          <View style={styles.followUps}>
            {FOLLOW_UP_PROMPTS.map((prompt) => (
              <PressableScale
                key={prompt}
                onPress={() => onAsk(prompt)}
                accessibilityRole="button"
                accessibilityLabel={prompt}
                style={styles.followUpPill}>
                <Text style={styles.followUpText}>{prompt}</Text>
              </PressableScale>
            ))}
          </View>
          <Text style={styles.note}>
            Based on student ratings and posted hours. Ask again to refine, or tap × to start over.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.maroon,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  headerTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerText: {
    fontFamily: Typography.semiBold,
    fontSize: 11,
    color: Colors.goldSoft,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  body: {
    padding: 14,
    gap: 10,
  },
  thinkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  question: {
    fontFamily: Typography.semiBold,
    fontSize: 13,
    color: Colors.maroon,
  },
  message: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  building: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
    gap: 10,
  },
  buildingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  buildingName: {
    flex: 1,
    fontFamily: Typography.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.surface,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  ratingText: {
    fontFamily: Typography.semiBold,
    fontSize: 11,
    color: Colors.textPrimary,
  },
  spot: {
    gap: 4,
    paddingLeft: 10,
    borderLeftWidth: 3,
    borderLeftColor: Colors.goldSoft,
  },
  spotName: {
    fontFamily: Typography.bold,
    fontSize: 14,
    color: Colors.maroon,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  reason: {
    flex: 1,
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  missing: {
    flex: 1,
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.textMuted,
  },
  detail: {
    flex: 1,
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  followUps: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  followUpPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.maroon,
    backgroundColor: Colors.surface,
  },
  followUpText: {
    fontFamily: Typography.semiBold,
    fontSize: 12,
    color: Colors.maroon,
  },
  note: {
    fontFamily: Typography.medium,
    fontSize: 11,
    color: Colors.textMuted,
  },
});

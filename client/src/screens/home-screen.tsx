import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActivityFeedRow } from '@/components/activity-feed-row';
import { AppHeader } from '@/components/app-header';
import { Chip } from '@/components/chip';
import { GpsBanner } from '@/components/gps-banner';
import { LocationCard } from '@/components/location-card';
import { PressableScale } from '@/components/pressable-scale';
import { QuickRateSheet } from '@/components/quick-rate-sheet';
import { RatingDetailSheet } from '@/components/rating-detail-sheet';
import { SearchBar } from '@/components/search-bar';
import { TutorialSheet } from '@/components/tutorial-sheet';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { useAppData } from '@/context/app-context';
import { getLocationById } from '@/data/locations';
import { useCurrentBuilding } from '@/hooks/use-current-building';
import { askSpotAgent, FOLLOW_UP_PROMPTS, STARTER_PROMPTS, type SpotAgentResponse } from '@/services/spot-agent';
import { getUserById } from '@/data/users';
import { buildActivityFeed } from '@/utils/activity-feed';
import { groupSpacesByBuilding } from '@/utils/buildings';
import { applyDiscoveryFilters, DISCOVERY_FILTERS, type DiscoveryFilter } from '@/utils/discovery';
import { shortSpaceName } from '@/utils/explore';
import { floorLabel } from '@/utils/geo';
import { openStatus } from '@/utils/hours';
import { ratingAuthorLabel } from '@/utils/ratings';

/**
 * Home screen: the main landing view. Contains the combinable space filter
 * chips, the "Ask Calvin" search bar backed by the Spot Finder (live ratings and hours)
 * (with example questions and follow-ups that refine the last answer), a
 * scrollable carousel of popular buildings, and a live activity feed.
 */
export function HomeScreen() {
  const router = useRouter();
  const { addRating, account, spaces, ratings, locations, settings, refreshRatings, markHelpful } = useAppData();
  // The clock the feed's "5 min ago" labels count from, moved on every minute.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);
  // The newest ratings from every student, rebuilt whenever ratings reload.
  const feed = useMemo(() => buildActivityFeed(ratings, { spaces, locations, now }), [ratings, spaces, locations, now]);
  // The rating opened from the feed, shown in a pop-up.
  const [openRatingId, setOpenRatingId] = useState<number | null>(null);
  const openRating = ratings.find((rating) => rating.id === openRatingId) ?? null;
  const openSpace = openRating ? spaces.find((space) => space.id === openRating.spaceId) : undefined;
  const openBuilding = openSpace ? locations.find((location) => location.id === openSpace.locationId) : undefined;
  const openPlaceName = openSpace ? [openSpace.name, openBuilding?.name].filter(Boolean).join(' · ') : '';
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await refreshRatings();
    setRefreshing(false);
  };
  // The building the student is in, from the phone's location (only while
  // Geolocation is on in Profile). GPS can't tell floors apart, so the
  // student picks the floor.
  const { status: locationStatus, building: currentBuilding, retry: retryLocation } = useCurrentBuilding(
    settings.geolocation,
    locations,
  );
  const [pickedSpaceId, setPickedSpaceId] = useState<number | undefined>();
  const floorChoices = useMemo(
    () =>
      currentBuilding
        ? spaces
            .filter((space) => space.locationId === currentBuilding.id)
            .map((space) => ({ spaceId: space.id, label: floorLabel(space, currentBuilding) }))
        : [],
    [currentBuilding, spaces],
  );
  // Keep the pick only if it belongs to the current building; a building with
  // one area needs no pick.
  const selectedSpaceId = floorChoices.some((floor) => floor.spaceId === pickedSpaceId)
    ? pickedSpaceId
    : floorChoices.length === 1
      ? floorChoices[0].spaceId
      : undefined;
  const [search, setSearch] = useState('');
  const [activeFilters, setActiveFilters] = useState<DiscoveryFilter[]>([]);
  const [quickRateVisible, setQuickRateVisible] = useState(false);
  const [agentResponse, setAgentResponse] = useState<SpotAgentResponse | null>(null);
  const [agentThinking, setAgentThinking] = useState(false);
  const latestQuery = useRef(0);

  // Recompute the visible spaces whenever the active filters change.
  // A space must meet every active filter to be shown.
  const filteredSpaces = useMemo(
    () => applyDiscoveryFilters(spaces, ratings, activeFilters),
    [activeFilters, spaces, ratings],
  );

  // One carousel card per building, so a building with several spaces (e.g.
  // Hekman's five floors) shows once. A building appears when any of its
  // spaces passes the filters; tapping it opens all of its spaces.
  const buildings = useMemo(() => groupSpacesByBuilding(filteredSpaces, getLocationById), [filteredSpaces]);

  // "5 spaces", or "2 of 5 spaces match" when filters hide some of them.
  const spaceCountLabel = (locationId: number, matching: number) => {
    const total = spaces.filter((space) => space.locationId === locationId).length;
    if (matching < total) return `${matching} of ${total} spaces match`;
    return `${total} ${total === 1 ? 'space' : 'spaces'}`;
  };

  const toggleFilter = (filter: DiscoveryFilter) => {
    setActiveFilters((current) =>
      current.includes(filter) ? current.filter((item) => item !== filter) : [...current, filter],
    );
  };

  // Sends a question (typed, or a tapped example) to the Spot Finder and clears
  // the input while the answer loads. While an answer is showing, the new
  // question can refine it ("something quieter").
  const askCalvin = async (question = search) => {
    const nextQuestion = question.trim();
    if (!nextQuestion) return;
    setSearch('');
    setAgentThinking(true);
    const queryId = ++latestQuery.current;
    const response = await askSpotAgent(nextQuestion, spaces, {
      locations,
      ratings,
      now: new Date(),
      previous: agentResponse?.conversation,
    });
    // Ignore answers to older questions if the user asked again in the meantime.
    if (queryId !== latestQuery.current) return;
    setAgentResponse(response);
    setAgentThinking(false);
  };

  const firstName = account?.firstName;
  // The ? button's walkthrough of the app.
  const [tutorialOpen, setTutorialOpen] = useState(false);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.maroon} />}>
        <AppHeader
          title={firstName ? `Hi, ${firstName} 👋` : 'Hi there 👋'}
          subtitle="Calvin University"
          rightAccessory={
            <PressableScale
              onPress={() => setTutorialOpen(true)}
              hitSlop={8}
              style={styles.helpButton}
              accessibilityRole="button"
              accessibilityLabel="How to use Calvin Ratings">
              <Ionicons name="help" size={20} color={Colors.maroon} />
            </PressableScale>
          }
        />

        <View style={styles.section}>
          <SearchBar
            value={search}
            onChangeText={setSearch}
            onSubmit={() => askCalvin()}
            placeholder={agentResponse ? 'Refine: "something quieter"' : 'Ask: "quiet study spot near the library"'}
          />
          {!agentThinking && !agentResponse ? (
            // Example questions in one row that scrolls sideways.
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.starterScroll}
              contentContainerStyle={styles.starterRow}>
              {STARTER_PROMPTS.map((prompt) => (
                <Chip key={prompt} label={prompt} icon="sparkles-outline" onPress={() => askCalvin(prompt)} />
              ))}
            </ScrollView>
          ) : null}
          {agentThinking ? (
            <View style={styles.recommendationCard}>
              <View style={styles.thinkingRow}>
                <ActivityIndicator color={Colors.goldSoft} size="small" />
                <Text style={styles.recommendationQuestion}>Finding the best spot for you…</Text>
              </View>
            </View>
          ) : agentResponse ? (
            <View style={styles.recommendationCard}>
              <View style={styles.recommendationEyebrow}>
                <View style={styles.eyebrowRow}>
                  <Text style={styles.recommendationLabel}>Spot Finder · live campus data</Text>
                  <PressableScale onPress={() => setAgentResponse(null)} hitSlop={8} accessibilityLabel="Dismiss recommendation">
                    <Ionicons name="close" size={16} color={Colors.goldSoft} />
                  </PressableScale>
                </View>
                <Text style={styles.recommendationQuestion}>&ldquo;{agentResponse.query}&rdquo;</Text>
                <Text style={styles.recommendationReason}>{agentResponse.message}</Text>
              </View>
              {agentResponse.recommendations.map((recommendation) => {
                const { space } = recommendation;
                const loc = locations.find((item) => item.id === space.locationId) ?? getLocationById(space.locationId);
                const spaceName = shortSpaceName(space.name, loc?.name);
                return (
                  <PressableScale
                    key={space.id}
                    onPress={() => router.push(`/location/${space.locationId}` as never)}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${loc?.name ?? space.name}`}
                    style={styles.recommendationBody}>
                    <View style={styles.eyebrowRow}>
                      <Text style={styles.recommendationTitle}>{loc?.name ?? space.name}</Text>
                      <Ionicons name="chevron-forward" size={16} color={Colors.goldSoft} />
                    </View>
                    {spaceName !== loc?.name ? <Text style={styles.recommendationSpace}>{spaceName}</Text> : null}
                    {recommendation.reasons.map((reason) => (
                      <Text key={reason} style={styles.recommendationReason}>
                        {`✓ ${reason}`}
                      </Text>
                    ))}
                    {recommendation.missing.length > 0 ? (
                      <Text style={styles.recommendationNote}>{`Missing: ${recommendation.missing.join(', ')}`}</Text>
                    ) : null}
                    {recommendation.details.map((detail) => (
                      <Text key={detail} style={styles.recommendationDetail}>
                        {`• ${detail}`}
                      </Text>
                    ))}
                  </PressableScale>
                );
              })}
              <View style={styles.promptRow}>
                {FOLLOW_UP_PROMPTS.map((prompt) => (
                  <PressableScale
                    key={prompt}
                    onPress={() => askCalvin(prompt)}
                    accessibilityRole="button"
                    accessibilityLabel={prompt}
                    style={styles.followUpPill}>
                    <Text style={styles.followUpText}>{prompt}</Text>
                  </PressableScale>
                ))}
              </View>
              <Text style={styles.recommendationNote}>
                Based on student ratings and posted hours. Ask again to refine, or tap × to start over.
              </Text>
            </View>
          ) : null}
          <View style={styles.filterRow}>
            {DISCOVERY_FILTERS.map((filter) => (
              <Chip
                key={filter.key}
                label={filter.label}
                selected={activeFilters.includes(filter.key)}
                onPress={() => toggleFilter(filter.key)}
              />
            ))}
            {activeFilters.length > 0 ? (
              <Chip label="Clear" icon="close" onPress={() => setActiveFilters([])} />
            ) : null}
          </View>
        </View>

        <View style={styles.section}>
          <GpsBanner
            status={locationStatus}
            building={currentBuilding}
            floors={floorChoices}
            selectedSpaceId={selectedSpaceId}
            onSelectSpace={setPickedSpaceId}
            onRate={() => setQuickRateVisible(true)}
            onRetry={retryLocation}
            onTurnOn={() => router.push('/profile')}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Popular On-Campus Today</Text>
          <FlatList
            data={buildings}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => String(item.location.id)}
            contentContainerStyle={styles.carousel}
            renderItem={({ item }) => (
              <LocationCard
                stats={item}
                name={item.location.name}
                subtitle={spaceCountLabel(item.location.id, item.spaces.length)}
                image={item.location.image}
                openStatus={openStatus(item.location, new Date(now))}
                onPress={() => router.push(`/location/${item.location.id}` as never)}
              />
            )}
            ListEmptyComponent={
              <Text style={styles.emptyText}>No spots match all of your filters. Tap Clear to reset.</Text>
            }
          />
        </View>

        <View style={styles.section}>
          <View style={styles.feedHeading}>
            <Text style={styles.sectionTitle}>Live Activity Feed</Text>
            <Text style={styles.feedCaption}>
              The latest ratings from other students: how busy and how loud each space is right now.
            </Text>
          </View>
          <View style={styles.feedCard}>
            {feed.map((item) => (
              <ActivityFeedRow
                key={item.id}
                item={item}
                onPress={item.ratingId !== undefined ? () => setOpenRatingId(item.ratingId ?? null) : undefined}
              />
            ))}
            {feed.length === 0 ? (
              <Text style={styles.emptyText}>No ratings yet. Tap + to rate the space you&apos;re in.</Text>
            ) : null}
          </View>
        </View>
      </ScrollView>

      <RatingDetailSheet
        rating={openRating}
        placeName={openPlaceName}
        author={
          openRating ? ratingAuthorLabel(openRating, { currentUserId: account?.id, findUser: getUserById }) : ''
        }
        minutesAgo={
          openRating ? Math.max(0, Math.floor((now - new Date(openRating.createdAt).getTime()) / 60000)) : 0
        }
        onClose={() => setOpenRatingId(null)}
        onUpvote={openRating && account ? () => markHelpful(openRating.id) : undefined}
        onSeeAllReviews={() => {
          const spaceId = openRating?.spaceId;
          setOpenRatingId(null);
          if (spaceId !== undefined) router.push(`/space/${spaceId}` as never);
        }}
      />

      <QuickRateSheet
        // Remount when the floor changes so the form opens on the picked floor.
        key={selectedSpaceId ?? 'none'}
        visible={quickRateVisible}
        onClose={() => setQuickRateVisible(false)}
        spaceId={selectedSpaceId ?? spaces[0]?.id ?? 1}
        onSubmit={addRating}
      />
      <TutorialSheet visible={tutorialOpen} onClose={() => setTutorialOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingBottom: 32,
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 18,
    gap: 12,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  thinkingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  eyebrowRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    paddingVertical: 12,
  },
  recommendationCard: {
    backgroundColor: Colors.maroon,
    borderRadius: 16,
    padding: 16,
    gap: 8,
  },
  recommendationEyebrow: {
    gap: 4,
  },
  recommendationLabel: {
    fontFamily: Typography.semiBold,
    fontSize: 11,
    color: Colors.goldSoft,
    textTransform: 'uppercase',
  },
  recommendationQuestion: {
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.white,
  },
  recommendationBody: {
    borderTopWidth: 1,
    borderTopColor: Colors.maroonSoft,
    paddingTop: 10,
    gap: 3,
  },
  recommendationTitle: {
    fontFamily: Typography.bold,
    fontSize: 17,
    color: Colors.white,
  },
  recommendationReason: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.white,
  },
  recommendationSpace: {
    fontFamily: Typography.semiBold,
    fontSize: 13,
    color: Colors.goldSoft,
  },
  recommendationDetail: {
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.white,
    opacity: 0.85,
  },
  starterScroll: {
    marginHorizontal: -20,
  },
  starterRow: {
    gap: 8,
    paddingHorizontal: 20,
  },
  promptRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  followUpPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Colors.goldSoft,
  },
  followUpText: {
    fontFamily: Typography.semiBold,
    fontSize: 12,
    color: Colors.white,
  },
  recommendationNote: {
    fontFamily: Typography.medium,
    fontSize: 11,
    color: Colors.goldSoft,
  },
  sectionTitle: {
    fontFamily: Typography.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  carousel: {
    gap: 12,
    paddingRight: 8,
  },
  feedHeading: {
    gap: 2,
  },
  feedCaption: {
    fontFamily: Typography.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  helpButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.maroon,
  },
  feedCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
  },
});

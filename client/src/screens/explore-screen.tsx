import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActionButton } from '@/components/action-button';
import { AppHeader } from '@/components/app-header';
import { Chip } from '@/components/chip';
import { ExploreSpaceRow } from '@/components/explore-space-row';
import { OpenStatusBadge } from '@/components/open-status-badge';
import { PressableScale } from '@/components/pressable-scale';
import { SearchBar } from '@/components/search-bar';
import { Colors } from '@/constants/colors';
import { Typography } from '@/constants/typography';
import { useAppData } from '@/context/app-context';
import { categories } from '@/data/categories';
import { openStatus } from '@/utils/hours';
import {
  buildExploreGroups,
  EXPLORE_SORTS,
  NO_EXPLORE_FILTERS,
  shortSpaceName,
  spaceCountLabel,
  type ExploreFilters,
  type ExploreSort,
} from '@/utils/explore';

/** How often "Open now" re-checks the time. */
const CLOCK_TICK_MS = 60 * 1000;

/** "study" → "Study". */
function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Explore screen: find a space anywhere on campus.
 *
 * Home shows what is happening now; Explore is for comparing spaces. Students
 * search by name, narrow the list with filter chips (quiet, open now, or a
 * category), pick a sort, and scan a compact list of spaces grouped by
 * building. Tapping a space opens its reviews; tapping a building's name
 * opens the building. Everything comes from the live app data.
 */
export function ExploreScreen() {
  const router = useRouter();
  const { ratings, locations, spaces } = useAppData();
  const [filters, setFilters] = useState<ExploreFilters>(NO_EXPLORE_FILTERS);
  const [sort, setSort] = useState<ExploreSort>('least-busy');
  // The time "Open now" checks against, moved forward every minute.
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), CLOCK_TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const groups = useMemo(
    () => buildExploreGroups(spaces, locations, ratings, filters, sort, now),
    [spaces, locations, ratings, filters, sort, now],
  );

  const update = (change: Partial<ExploreFilters>) => setFilters((current) => ({ ...current, ...change }));
  const hasFilters =
    filters.query.trim() !== '' || filters.categoryId !== null || filters.quiet || filters.openNow;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}>
        <AppHeader title="Explore" subtitle="Every space on campus" />

        <View style={styles.section}>
          <SearchBar
            value={filters.query}
            onChangeText={(query) => update({ query })}
            placeholder="Search spaces or buildings"
            icon="search-outline"
            returnKeyType="search"
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          style={styles.chipScroll}>
          <Chip
            label="Quiet"
            icon="volume-low-outline"
            selected={filters.quiet}
            onPress={() => update({ quiet: !filters.quiet })}
          />
          <Chip
            label="Open now"
            icon="time-outline"
            selected={filters.openNow}
            onPress={() => update({ openNow: !filters.openNow })}
          />
          {categories.map((category) => (
            <Chip
              key={category.id}
              label={capitalize(category.name)}
              selected={filters.categoryId === category.id}
              // Tapping the selected category again shows every category.
              onPress={() => update({ categoryId: filters.categoryId === category.id ? null : category.id })}
            />
          ))}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.chipRow, styles.sortRow]}
          style={styles.chipScroll}>
          <Text style={styles.sortLabel}>Sort</Text>
          {EXPLORE_SORTS.map((option) => (
            <Chip
              key={option.key}
              label={option.label}
              selected={sort === option.key}
              onPress={() => setSort(option.key)}
            />
          ))}
        </ScrollView>

        <View style={styles.section}>
          <Text style={styles.count}>{spaceCountLabel(groups)}</Text>

          {groups.length > 0 ? (
            groups.map((group) => (
              <View key={group.location?.id ?? 'other'} style={styles.group}>
                {group.location ? (
                  <PressableScale
                    style={styles.groupHeader}
                    scaleTo={0.98}
                    onPress={() => router.push(`/location/${group.location!.id}` as never)}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${group.location.name}`}>
                    {/* The building's photo, shown once for all its spaces. */}
                    <Image source={group.location.image} style={styles.groupImage} contentFit="cover" />
                    <Text style={styles.groupTitle}>{group.location.name}</Text>
                    <OpenStatusBadge status={openStatus(group.location, now)} compact />
                    <Ionicons name="chevron-forward" size={14} color={Colors.textMuted} />
                  </PressableScale>
                ) : (
                  <Text style={[styles.groupTitle, styles.groupHeader]}>Other spaces</Text>
                )}
                <View style={styles.groupCard}>
                  {group.rows.map((row, index) => (
                    <Fragment key={row.space.id}>
                      {index > 0 ? <View style={styles.divider} /> : null}
                      <ExploreSpaceRow
                        space={row.space}
                        summary={row.summary}
                        // The building is the heading, so don't repeat it in each row.
                        displayName={shortSpaceName(row.space.name, group.location?.name)}
                        onPress={() => router.push(`/space/${row.space.id}` as never)}
                      />
                    </Fragment>
                  ))}
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No spaces match</Text>
              <Text style={styles.emptySubtitle}>Try another search or fewer filters.</Text>
              {hasFilters ? (
                <ActionButton label="Clear filters" variant="outline" onPress={() => setFilters(NO_EXPLORE_FILTERS)} />
              ) : null}
            </View>
          )}

          <PressableScale style={styles.suggestCard} onPress={() => router.push('/suggestions')} accessibilityRole="button">
            <Ionicons name="add-circle-outline" size={22} color={Colors.maroon} />
            <View style={styles.suggestCopy}>
              <Text style={styles.suggestTitle}>Don&apos;t see your spot?</Text>
              <Text style={styles.suggestSubtitle}>Suggest a space or vote on what other students found.</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          </PressableScale>
        </View>
      </ScrollView>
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
    marginTop: 14,
    gap: 10,
  },
  chipScroll: {
    marginTop: 12,
    flexGrow: 0,
  },
  chipRow: {
    paddingHorizontal: 20,
    gap: 8,
  },
  count: {
    fontFamily: Typography.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  sortLabel: {
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  sortRow: {
    alignItems: 'center',
  },
  group: {
    gap: 6,
    marginBottom: 8,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    paddingVertical: 2,
  },
  groupImage: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Colors.surfaceAlt,
  },
  groupTitle: {
    fontFamily: Typography.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  groupCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    backgroundColor: Colors.surface,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginLeft: 14,
  },
  suggestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.maroonSoft,
    padding: 14,
  },
  suggestCopy: {
    flex: 1,
    gap: 2,
  },
  suggestTitle: {
    fontFamily: Typography.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  suggestSubtitle: {
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  emptyState: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: Typography.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  emptySubtitle: {
    fontFamily: Typography.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
});

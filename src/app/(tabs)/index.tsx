import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivePlaybackBar } from '@/components/ActivePlaybackBar';
import { AdaptiveBannerSlot } from '@/components/AdaptiveBannerSlot';
import { SoundDetailSheet } from '@/components/SoundDetailSheet';
import { SoundTile } from '@/components/SoundTile';
import { useAppState } from '@/features/AppStateContext';
import { CATEGORIES, filterSounds, SOUNDS } from '@/features/sounds/catalog';
import type { SoundCategoryId, SoundItem } from '@/features/sounds/types';
import { analyticsService } from '@/services/analyticsService';
import { colors, radius, spacing, typography } from '@/theme';

export default function SoundsScreen() {
  const router = useRouter();
  const {
    prefs,
    favoriteSet,
    playback,
    playSound,
    unlockBonusPackWithAd,
    maybeShowInterstitialOnBrowseReturn,
  } = useAppState();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<SoundCategoryId | 'all'>('all');
  const [detailSound, setDetailSound] = useState<SoundItem | null>(null);

  const filteredSounds = useMemo(
    () =>
      filterSounds(SOUNDS, {
        query,
        category: selectedCategory,
        includeBonus: prefs.bonusPackUnlocked,
      }),
    [prefs.bonusPackUnlocked, query, selectedCategory],
  );

  const handleSelectCategory = (category: SoundCategoryId | 'all') => {
    setSelectedCategory(category);
    analyticsService.logEvent('category_view', { category });
  };

  const handleCloseDetail = () => {
    setDetailSound(null);
    void maybeShowInterstitialOnBrowseReturn();
  };

  const handleUnlockBonus = async () => {
    const res = await unlockBonusPackWithAd();
    if (!res.ok) {
      Alert.alert('Bonus Pack', res.message);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Prank Sounds</Text>
        <Pressable
          style={({ pressed }) => [styles.haircutBtn, pressed && styles.pressed]}
          onPress={() => router.push('/haircut')}
          accessibilityRole="button"
          accessibilityLabel="Open Haircut Mode"
        >
          <Ionicons name="cut-outline" size={18} color={colors.accent} />
          <Text style={styles.haircutBtnText}>Haircut</Text>
        </Pressable>
      </View>

      {/* Search */}
      <View style={styles.searchWrap}>
        <Ionicons name="search-outline" size={18} color={colors.textMuted} />
        <TextInput
          style={styles.searchInput}
          value={query}
          onChangeText={setQuery}
          placeholder="Search sounds or categories"
          placeholderTextColor={colors.textMuted}
          returnKeyType="search"
          clearButtonMode="while-editing"
          accessibilityLabel="Search sounds"
        />
        {query.length > 0 ? (
          <Pressable
            style={styles.clearBtn}
            onPress={() => setQuery('')}
            accessibilityRole="button"
            accessibilityLabel="Clear search"
          >
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {/* Category Chips */}
      <View style={styles.categoriesWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesContent}
        >
          <Pressable
            style={[styles.chip, selectedCategory === 'all' && styles.chipActive]}
            onPress={() => handleSelectCategory('all')}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedCategory === 'all' }}
          >
            <Text style={[styles.chipText, selectedCategory === 'all' && styles.chipTextActive]}>
              All
            </Text>
          </Pressable>

          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => handleSelectCategory(cat.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* 2-Column Sound Grid */}
      <FlatList
        data={filteredSounds}
        keyExtractor={(item) => item.id}
        numColumns={2}
        contentContainerStyle={styles.listContent}
        columnWrapperStyle={styles.columnWrap}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <SoundTile
            sound={item}
            isActive={playback.isPlaying && playback.activeSoundId === item.id}
            isFavorite={favoriteSet.has(item.id)}
            onPlay={(s) => void playSound(s)}
            onOpenDetail={setDetailSound}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Ionicons name="search-outline" size={32} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No matching sounds</Text>
            <Text style={styles.emptySub}>Try a different keyword or category.</Text>
            {query.length > 0 || selectedCategory !== 'all' ? (
              <Pressable
                style={styles.resetFilterBtn}
                onPress={() => {
                  setQuery('');
                  setSelectedCategory('all');
                }}
              >
                <Text style={styles.resetFilterText}>Show All Sounds</Text>
              </Pressable>
            ) : null}
          </View>
        }
        ListFooterComponent={
          !prefs.bonusPackUnlocked && selectedCategory === 'all' && !query.trim() ? (
            <Pressable
              style={styles.bonusCard}
              onPress={() => void handleUnlockBonus()}
              accessibilityRole="button"
              accessibilityLabel="Unlock 8 bonus sounds by watching a short ad"
            >
              <View style={styles.bonusTextWrap}>
                <Text style={styles.bonusTitle}>Bonus Sound Pack (8 extra clips)</Text>
                <Text style={styles.bonusSub}>Optional rewarded video unlock</Text>
              </View>
              <Ionicons name="play-circle-outline" size={24} color={colors.accent} />
            </Pressable>
          ) : undefined
        }
      />

      <ActivePlaybackBar />
      <AdaptiveBannerSlot hidden={Boolean(detailSound)} />
      <SoundDetailSheet sound={detailSound} onClose={handleCloseDetail} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  title: {
    ...typography.title,
    color: colors.textPrimary,
  },
  haircutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    minHeight: 40,
    gap: spacing.xs,
  },
  pressed: {
    opacity: 0.8,
  },
  haircutBtnText: {
    ...typography.label,
    color: colors.accent,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.xs,
    minHeight: spacing.touchMin,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
    paddingVertical: spacing.xs,
  },
  clearBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoriesWrap: {
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  categoriesContent: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.md,
    minHeight: 40,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.textPrimary,
    borderColor: colors.textPrimary,
  },
  chipText: {
    ...typography.label,
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.accentText,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  },
  columnWrap: {
    gap: spacing.sm,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  emptyTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  emptySub: {
    ...typography.body,
    color: colors.textSecondary,
  },
  resetFilterBtn: {
    marginTop: spacing.xs,
    minHeight: spacing.touchMin,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetFilterText: {
    ...typography.label,
    color: colors.textPrimary,
  },
  bonusCard: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    minHeight: 60,
  },
  bonusTextWrap: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  bonusTitle: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  bonusSub: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});

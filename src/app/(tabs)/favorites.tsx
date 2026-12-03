import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivePlaybackBar } from '@/components/ActivePlaybackBar';
import { AdaptiveBannerSlot } from '@/components/AdaptiveBannerSlot';
import { SoundDetailSheet } from '@/components/SoundDetailSheet';
import { SoundTile } from '@/components/SoundTile';
import { useAppState } from '@/features/AppStateContext';
import { filterSounds, SOUNDS } from '@/features/sounds/catalog';
import type { SoundItem } from '@/features/sounds/types';
import { colors, spacing, typography } from '@/theme';

export default function FavoritesScreen() {
  const { prefs, favoriteSet, playback, playSound, maybeShowInterstitialOnBrowseReturn } =
    useAppState();
  const [detailSound, setDetailSound] = useState<SoundItem | null>(null);

  const favoriteSounds = useMemo(
    () =>
      filterSounds(SOUNDS, {
        favoritesOnly: true,
        favoriteIds: favoriteSet,
        includeBonus: prefs.bonusPackUnlocked,
      }),
    [favoriteSet, prefs.bonusPackUnlocked],
  );

  const handleCloseDetail = () => {
    setDetailSound(null);
    void maybeShowInterstitialOnBrowseReturn();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Favorites</Text>
      </View>

      <FlatList
        data={favoriteSounds}
        keyExtractor={(item) => item.id}
        numColumns={2}
        contentContainerStyle={styles.listContent}
        columnWrapperStyle={styles.columnWrap}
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
            <Ionicons name="heart-outline" size={36} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No favorites yet</Text>
            <Text style={styles.emptySub}>
              Open options on any sound to save it here.
            </Text>
          </View>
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
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  title: {
    ...typography.title,
    color: colors.textPrimary,
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
    flexGrow: 1,
  },
  columnWrap: {
    gap: spacing.sm,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  emptyTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  emptySub: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});

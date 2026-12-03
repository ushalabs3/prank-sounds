import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SoundItem } from '@/features/sounds/types';
import { colors, radius, spacing, typography } from '@/theme';

interface SoundTileProps {
  sound: SoundItem;
  isActive: boolean;
  isFavorite: boolean;
  onPlay: (sound: SoundItem) => void;
  onOpenDetail: (sound: SoundItem) => void;
}

export function SoundTile({
  sound,
  isActive,
  isFavorite,
  onPlay,
  onOpenDetail,
}: SoundTileProps) {
  return (
    <View style={[styles.card, isActive && styles.cardActive]}>
      <Pressable
        style={({ pressed }) => [styles.mainTouch, pressed && styles.pressed]}
        onPress={() => onPlay(sound)}
        onLongPress={() => onOpenDetail(sound)}
        accessibilityRole="button"
        accessibilityLabel={`Play ${sound.label}`}
        accessibilityState={{ selected: isActive }}
      >
        <View style={[styles.iconWrap, isActive && styles.iconWrapActive]}>
          <Ionicons
            name={(isActive ? 'volume-high' : sound.icon) as keyof typeof Ionicons.glyphMap}
            size={22}
            color={isActive ? colors.accentText : colors.accent}
          />
        </View>
        <Text style={styles.label} numberOfLines={2}>
          {sound.label}
        </Text>
      </Pressable>

      <Pressable
        style={({ pressed }) => [styles.detailBtn, pressed && styles.pressed]}
        onPress={() => onOpenDetail(sound)}
        accessibilityRole="button"
        accessibilityLabel={`Options for ${sound.label}`}
        hitSlop={4}
      >
        <Ionicons
          name={isFavorite ? 'heart' : 'ellipsis-horizontal'}
          size={18}
          color={isFavorite ? colors.accent : colors.textMuted}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 68,
    overflow: 'hidden',
  },
  cardActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
    borderWidth: 1.5,
  },
  mainTouch: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.xs,
    gap: spacing.sm,
    minHeight: 68,
  },
  pressed: {
    backgroundColor: colors.surfacePressed,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: colors.accent,
  },
  label: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
    flex: 1,
    fontSize: 14,
    lineHeight: 18,
  },
  detailBtn: {
    width: spacing.touchMin,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

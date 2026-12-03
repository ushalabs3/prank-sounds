import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppState } from '@/features/AppStateContext';
import { getSoundById } from '@/features/sounds/catalog';
import { colors, radius, spacing, typography } from '@/theme';

export function ActivePlaybackBar() {
  const { playback, timer, stopSound, cancelTimer } = useAppState();

  if (timer.status === 'running' && timer.soundId) {
    const sound = getSoundById(timer.soundId);
    return (
      <View style={styles.bar} accessibilityLiveRegion="polite">
        <View style={styles.info}>
          <Ionicons name="timer-outline" size={20} color={colors.accent} />
          <View style={styles.textWrap}>
            <Text style={styles.title} numberOfLines={1}>
              {sound?.label ?? 'Scheduled Sound'}
            </Text>
            <Text style={styles.sub}>Playing in {timer.remainingSeconds}s</Text>
          </View>
        </View>
        <Pressable
          style={({ pressed }) => [styles.stopBtn, pressed && styles.stopBtnPressed]}
          onPress={cancelTimer}
          accessibilityRole="button"
          accessibilityLabel="Cancel timer"
        >
          <Ionicons name="close" size={18} color={colors.accentText} />
          <Text style={styles.stopText}>Cancel</Text>
        </Pressable>
      </View>
    );
  }

  if (playback.isPlaying && playback.activeSoundId) {
    const sound = getSoundById(playback.activeSoundId);
    return (
      <View style={styles.bar} accessibilityLiveRegion="polite">
        <View style={styles.info}>
          <Ionicons name="volume-high" size={20} color={colors.accent} />
          <View style={styles.textWrap}>
            <Text style={styles.title} numberOfLines={1}>
              {sound?.label ?? 'Playing'}
            </Text>
            <Text style={styles.sub}>{playback.isLooping ? 'Looping' : 'Playing'}</Text>
          </View>
        </View>
        <Pressable
          style={({ pressed }) => [styles.stopBtn, pressed && styles.stopBtnPressed]}
          onPress={stopSound}
          accessibilityRole="button"
          accessibilityLabel="Stop sound"
        >
          <Ionicons name="stop" size={16} color={colors.accentText} />
          <Text style={styles.stopText}>Stop</Text>
        </Pressable>
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  info: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  textWrap: {
    flex: 1,
  },
  title: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  sub: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  stopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.textPrimary,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    minHeight: spacing.touchMin,
    minWidth: 88,
    gap: spacing.xs,
  },
  stopBtnPressed: {
    opacity: 0.85,
  },
  stopText: {
    ...typography.label,
    color: colors.accentText,
  },
});

import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAppState } from '@/features/AppStateContext';
import { getCategoryLabel } from '@/features/sounds/catalog';
import type { SoundItem } from '@/features/sounds/types';
import {
  clampTimerSeconds,
  MAX_TIMER_SECONDS,
  MIN_TIMER_SECONDS,
  PRESET_TIMER_SECONDS,
} from '@/features/timer/timerLogic';
import { colors, radius, spacing, typography } from '@/theme';

interface SoundDetailSheetProps {
  sound: SoundItem | null;
  onClose: () => void;
}

export function SoundDetailSheet({ sound, onClose }: SoundDetailSheetProps) {
  const {
    favoriteSet,
    playback,
    timer,
    playSound,
    stopSound,
    setLoop,
    toggleFavorite,
    startTimer,
    cancelTimer,
    shareSound,
  } = useAppState();

  const [loopEnabled, setLoopEnabled] = useState(false);
  const [customSeconds, setCustomSeconds] = useState('');
  const [shareMessage, setShareMessage] = useState<string | null>(null);

  if (!sound) return null;

  const isThisPlaying = playback.isPlaying && playback.activeSoundId === sound.id;
  const isThisTimerRunning = timer.status === 'running' && timer.soundId === sound.id;
  const isFav = favoriteSet.has(sound.id);

  const handleToggleLoop = (val: boolean) => {
    setLoopEnabled(val);
    if (isThisPlaying) {
      setLoop(val);
    }
  };

  const handlePlayOrStop = () => {
    if (isThisPlaying) {
      stopSound();
    } else {
      void playSound(sound, { loop: loopEnabled });
    }
  };

  const handleStartCustomTimer = () => {
    const parsed = Number.parseInt(customSeconds, 10);
    if (Number.isNaN(parsed)) return;
    startTimer(sound, clampTimerSeconds(parsed));
    setCustomSeconds('');
  };

  const handleShare = async () => {
    setShareMessage(null);
    const res = await shareSound(sound);
    if (!res.ok && res.reason) {
      setShareMessage(res.reason);
    }
  };

  return (
    <Modal
      visible={Boolean(sound)}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTouch} onPress={onClose} accessibilityLabel="Close details" />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconBox}>
                <Ionicons
                  name={sound.icon as keyof typeof Ionicons.glyphMap}
                  size={24}
                  color={colors.accent}
                />
              </View>
              <View style={styles.titleBlock}>
                <Text style={styles.title} numberOfLines={1}>
                  {sound.label}
                </Text>
                <Text style={styles.meta}>
                  {getCategoryLabel(sound.category)} · {(sound.durationMs / 1000).toFixed(1)}s
                </Text>
              </View>
            </View>

            <View style={styles.headerActions}>
              <Pressable
                style={styles.iconBtn}
                onPress={() => toggleFavorite(sound.id)}
                accessibilityRole="button"
                accessibilityLabel={isFav ? 'Remove from favorites' : 'Add to favorites'}
              >
                <Ionicons
                  name={isFav ? 'heart' : 'heart-outline'}
                  size={24}
                  color={isFav ? colors.accent : colors.textSecondary}
                />
              </Pressable>
              <Pressable
                style={styles.iconBtn}
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </Pressable>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            {/* Play / Stop + Loop */}
            <View style={styles.row}>
              <Pressable
                style={[styles.primaryBtn, isThisPlaying && styles.stopBtn]}
                onPress={handlePlayOrStop}
                accessibilityRole="button"
              >
                <Ionicons
                  name={isThisPlaying ? 'stop' : 'play'}
                  size={20}
                  color={colors.accentText}
                />
                <Text style={styles.primaryBtnText}>
                  {isThisPlaying ? 'Stop' : 'Play'}
                </Text>
              </Pressable>

              <View style={styles.loopBox}>
                <Text style={styles.loopLabel}>Loop</Text>
                <Switch
                  value={isThisPlaying ? playback.isLooping : loopEnabled}
                  onValueChange={handleToggleLoop}
                  trackColor={{ false: colors.border, true: colors.accentBorder }}
                  thumbColor={
                    (isThisPlaying ? playback.isLooping : loopEnabled)
                      ? colors.accent
                      : colors.surface
                  }
                  accessibilityLabel="Loop sound"
                />
              </View>
            </View>

            {/* Prank Timer */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Prank Timer (foreground only)</Text>
              {isThisTimerRunning ? (
                <View style={styles.countdownRow}>
                  <Text style={styles.countdownText}>
                    Firing in {timer.remainingSeconds}s
                  </Text>
                  <Pressable style={styles.cancelBtn} onPress={cancelTimer}>
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  <View style={styles.presetRow}>
                    {PRESET_TIMER_SECONDS.map((sec) => (
                      <Pressable
                        key={sec}
                        style={styles.presetChip}
                        onPress={() => startTimer(sound, sec)}
                        accessibilityRole="button"
                        accessibilityLabel={`Set ${sec} second timer`}
                      >
                        <Text style={styles.presetText}>{sec}s</Text>
                      </Pressable>
                    ))}
                  </View>
                  <View style={styles.customRow}>
                    <TextInput
                      style={styles.customInput}
                      value={customSeconds}
                      onChangeText={setCustomSeconds}
                      placeholder={`Custom (${MIN_TIMER_SECONDS}–${MAX_TIMER_SECONDS}s)`}
                      placeholderTextColor={colors.textMuted}
                      keyboardType="number-pad"
                      maxLength={3}
                      returnKeyType="done"
                      onSubmitEditing={handleStartCustomTimer}
                    />
                    <Pressable
                      style={[
                        styles.customBtn,
                        !customSeconds.trim() && styles.customBtnDisabled,
                      ]}
                      onPress={handleStartCustomTimer}
                      disabled={!customSeconds.trim()}
                    >
                      <Text style={styles.customBtnText}>Start</Text>
                    </Pressable>
                  </View>
                </>
              )}
            </View>

            {/* Share */}
            <Pressable
              style={styles.shareBtn}
              onPress={handleShare}
              accessibilityRole="button"
              accessibilityLabel={`Share ${sound.label}`}
            >
              <Ionicons name="share-outline" size={20} color={colors.textPrimary} />
              <Text style={styles.shareBtnText}>Share Audio Clip</Text>
            </Pressable>

            {shareMessage ? <Text style={styles.shareNotice}>{shareMessage}</Text> : null}

            <Text style={styles.attribution}>
              {sound.attribution} · {sound.license}
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 24, 27, 0.45)',
    justifyContent: 'flex-end',
  },
  backdropTouch: {
    flex: 1,
  },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  meta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBtn: {
    width: spacing.touchMin,
    height: spacing.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    minHeight: spacing.touchMin,
    gap: spacing.xs,
  },
  stopBtn: {
    backgroundColor: colors.textPrimary,
  },
  primaryBtnText: {
    ...typography.bodyMedium,
    color: colors.accentText,
    fontWeight: '700',
  },
  loopBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: spacing.touchMin,
    gap: spacing.sm,
  },
  loopLabel: {
    ...typography.label,
    color: colors.textPrimary,
  },
  section: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  sectionLabel: {
    ...typography.label,
    color: colors.textSecondary,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  presetChip: {
    minWidth: 52,
    minHeight: spacing.touchMin,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: {
    ...typography.label,
    color: colors.textPrimary,
  },
  customRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  customInput: {
    flex: 1,
    minHeight: spacing.touchMin,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    color: colors.textPrimary,
    backgroundColor: colors.background,
    ...typography.body,
  },
  customBtn: {
    minHeight: spacing.touchMin,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.textPrimary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customBtnDisabled: {
    opacity: 0.4,
  },
  customBtnText: {
    ...typography.label,
    color: colors.accentText,
  },
  countdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countdownText: {
    ...typography.sectionTitle,
    color: colors.accent,
  },
  cancelBtn: {
    minHeight: spacing.touchMin,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    ...typography.label,
    color: colors.danger,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    minHeight: spacing.touchMin,
    gap: spacing.sm,
  },
  shareBtnText: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  shareNotice: {
    ...typography.caption,
    color: colors.danger,
    textAlign: 'center',
  },
  attribution: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
  },
});

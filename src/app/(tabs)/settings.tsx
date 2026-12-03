import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import React from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivePlaybackBar } from '@/components/ActivePlaybackBar';
import { useAppState } from '@/features/AppStateContext';
import { CORE_SOUNDS, SOUNDS } from '@/features/sounds/catalog';
import { adsService } from '@/services/adsService';
import { colors, radius, spacing, typography } from '@/theme';

const VOLUME_STEPS = [0.25, 0.5, 0.7, 1.0] as const;

export default function SettingsScreen() {
  const {
    prefs,
    ads,
    setVolume,
    setHapticsEnabled,
    setAnalyticsOptOut,
    unlockBonusPackWithAd,
    resetAllPreferences,
  } = useAppState();

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const volumePercent = Math.round(prefs.volume * 100);

  const handlePrivacyChoices = async () => {
    const opened = await adsService.openPrivacyOptions();
    if (!opened) {
      Alert.alert(
        'Privacy Choices',
        'Ad privacy choices are available when online in supported regions.',
      );
    }
  };

  const handleReset = () => {
    Alert.alert(
      'Reset Preferences',
      'Reset volume, haptics, favorites, and local settings to defaults?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => void resetAllPreferences(),
        },
      ],
    );
  };

  const handleUnlockBonus = async () => {
    const res = await unlockBonusPackWithAd();
    Alert.alert('Bonus Pack', res.message);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Settings</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Playback Volume */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>In-App Volume</Text>
            <Text style={styles.valueLabel}>{volumePercent}%</Text>
          </View>
          <View style={styles.volumeRow}>
            <Pressable
              style={styles.stepBtn}
              onPress={() => setVolume(prefs.volume - 0.1)}
              accessibilityRole="button"
              accessibilityLabel="Decrease volume"
            >
              <Ionicons name="remove" size={20} color={colors.textPrimary} />
            </Pressable>
            {VOLUME_STEPS.map((step) => {
              const active = Math.abs(prefs.volume - step) < 0.05;
              return (
                <Pressable
                  key={step}
                  style={[styles.presetBtn, active && styles.presetBtnActive]}
                  onPress={() => setVolume(step)}
                >
                  <Text style={[styles.presetText, active && styles.presetTextActive]}>
                    {Math.round(step * 100)}%
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              style={styles.stepBtn}
              onPress={() => setVolume(prefs.volume + 0.1)}
              accessibilityRole="button"
              accessibilityLabel="Increase volume"
            >
              <Ionicons name="add" size={20} color={colors.textPrimary} />
            </Pressable>
          </View>
          <Text style={styles.note}>
            Safety note: Keep volume comfortable. Adjusts app playback only, not device volume.
          </Text>
        </View>

        {/* Haptics */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.labelCol}>
              <Text style={styles.sectionTitle}>Haptics</Text>
              <Text style={styles.subText}>Vibrate on button taps and haircut mode</Text>
            </View>
            <Switch
              value={prefs.hapticsEnabled}
              onValueChange={setHapticsEnabled}
              trackColor={{ false: colors.border, true: colors.accentBorder }}
              thumbColor={prefs.hapticsEnabled ? colors.accent : colors.surface}
              accessibilityLabel="Enable haptics"
            />
          </View>
        </View>

        {/* Bonus Sound Pack */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.labelCol}>
              <Text style={styles.sectionTitle}>Bonus Sound Pack</Text>
              <Text style={styles.subText}>
                {prefs.bonusPackUnlocked
                  ? 'Unlocked (8 extra sounds added)'
                  : '8 extra sounds via optional rewarded ad'}
              </Text>
            </View>
            {prefs.bonusPackUnlocked ? (
              <Ionicons name="checkmark-circle" size={24} color={colors.success} />
            ) : (
              <Pressable style={styles.smallBtn} onPress={() => void handleUnlockBonus()}>
                <Text style={styles.smallBtnText}>Unlock</Text>
              </Pressable>
            )}
          </View>
        </View>

        {/* Privacy & Analytics */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Privacy & Data</Text>
          <View style={styles.rowBetween}>
            <View style={styles.labelCol}>
              <Text style={styles.bodyLabel}>Disable coarse usage analytics</Text>
              <Text style={styles.subText}>No personal data or audio is ever collected</Text>
            </View>
            <Switch
              value={prefs.analyticsOptOut}
              onValueChange={setAnalyticsOptOut}
              trackColor={{ false: colors.border, true: colors.accentBorder }}
              thumbColor={prefs.analyticsOptOut ? colors.accent : colors.surface}
              accessibilityLabel="Disable analytics"
            />
          </View>

          {ads.privacyOptionsRequired ? (
            <Pressable style={styles.linkRow} onPress={() => void handlePrivacyChoices()}>
              <Text style={styles.linkText}>Ad Privacy Choices</Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        {/* About & Support */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>About</Text>
          <Text style={styles.subText}>
            Prank Sounds v{appVersion} · {CORE_SOUNDS.length} free offline sounds ({SOUNDS.length}{' '}
            total)
          </Text>
          <Text style={styles.subText}>
            Audio: Original procedural synthesis (CC0-1.0, Weekend Studio).
          </Text>
          <Text style={styles.subText}>Support: support@weekendstudio.example</Text>
        </View>

        {/* Reset */}
        <Pressable
          style={styles.resetBtn}
          onPress={handleReset}
          accessibilityRole="button"
          accessibilityLabel="Reset local preferences"
        >
          <Text style={styles.resetBtnText}>Reset Local Preferences</Text>
        </Pressable>
      </ScrollView>

      <ActivePlaybackBar />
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
  content: {
    padding: spacing.md,
    gap: spacing.md,
    paddingBottom: spacing.xl,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  labelCol: {
    flex: 1,
  },
  sectionTitle: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
  },
  bodyLabel: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  valueLabel: {
    ...typography.label,
    color: colors.accent,
  },
  subText: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  note: {
    ...typography.caption,
    color: colors.textMuted,
  },
  volumeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  stepBtn: {
    width: spacing.touchMin,
    height: spacing.touchMin,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetBtn: {
    flex: 1,
    minHeight: spacing.touchMin,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetBtnActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accent,
  },
  presetText: {
    ...typography.label,
    color: colors.textSecondary,
  },
  presetTextActive: {
    color: colors.accent,
  },
  smallBtn: {
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallBtnText: {
    ...typography.label,
    color: colors.accentText,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
    minHeight: spacing.touchMin,
  },
  linkText: {
    ...typography.bodyMedium,
    color: colors.accent,
  },
  resetBtn: {
    minHeight: spacing.touchMin,
    borderRadius: radius.md,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetBtnText: {
    ...typography.label,
    color: colors.danger,
  },
});

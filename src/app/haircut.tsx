import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppState } from '@/features/AppStateContext';
import { colors, radius, spacing, typography } from '@/theme';

export default function HaircutModeScreen() {
  const router = useRouter();
  const { prefs, isHaircutActive, startHaircut, stopHaircut, setHapticsEnabled } = useAppState();

  useEffect(() => {
    return () => {
      stopHaircut();
    };
  }, [stopHaircut]);

  const handleClose = () => {
    stopHaircut();
    router.back();
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Text style={styles.title}>Haircut Mode</Text>
        <Pressable
          style={styles.closeBtn}
          onPress={handleClose}
          accessibilityRole="button"
          accessibilityLabel="Close haircut mode"
        >
          <Ionicons name="close" size={24} color={colors.textPrimary} />
        </Pressable>
      </View>

      <View style={styles.body}>
        <View style={[styles.clipperCircle, isHaircutActive && styles.clipperCircleActive]}>
          <Ionicons
            name="cut-outline"
            size={56}
            color={isHaircutActive ? colors.accentText : colors.accent}
          />
        </View>

        <Text style={styles.statusTitle}>
          {isHaircutActive ? 'Clipper Running' : 'Clipper Ready'}
        </Text>
        <Text style={styles.statusSub}>
          Continuous electric clipper loop. Stops automatically when you leave the app.
        </Text>

        <Pressable
          style={({ pressed }) => [
            styles.actionBtn,
            isHaircutActive && styles.stopBtn,
            pressed && styles.pressed,
          ]}
          onPress={isHaircutActive ? stopHaircut : () => void startHaircut()}
          accessibilityRole="button"
          accessibilityLabel={isHaircutActive ? 'Stop clipper' : 'Start clipper'}
        >
          <Ionicons
            name={isHaircutActive ? 'stop' : 'play'}
            size={24}
            color={colors.accentText}
          />
          <Text style={styles.actionText}>
            {isHaircutActive ? 'Stop Clipper' : 'Start Clipper'}
          </Text>
        </Pressable>

        <View style={styles.hapticRow}>
          <View style={styles.hapticTextWrap}>
            <Text style={styles.hapticLabel}>Vibration feedback</Text>
            <Text style={styles.hapticSub}>Opt-in, foreground only</Text>
          </View>
          <Switch
            value={prefs.hapticsEnabled}
            onValueChange={setHapticsEnabled}
            trackColor={{ false: colors.border, true: colors.accentBorder }}
            thumbColor={prefs.hapticsEnabled ? colors.accent : colors.surface}
            accessibilityLabel="Toggle clipper vibration feedback"
          />
        </View>
      </View>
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
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    ...typography.title,
    color: colors.textPrimary,
  },
  closeBtn: {
    width: spacing.touchMin,
    height: spacing.touchMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  clipperCircle: {
    width: 120,
    height: 120,
    borderRadius: radius.full,
    backgroundColor: colors.accentSoft,
    borderWidth: 2,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  clipperCircleActive: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  statusTitle: {
    ...typography.title,
    color: colors.textPrimary,
  },
  statusSub: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 300,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    minHeight: 56,
    width: '100%',
    maxWidth: 280,
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  stopBtn: {
    backgroundColor: colors.textPrimary,
  },
  pressed: {
    opacity: 0.88,
  },
  actionText: {
    ...typography.sectionTitle,
    color: colors.accentText,
  },
  hapticRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    width: '100%',
    maxWidth: 320,
    marginTop: spacing.md,
    minHeight: 60,
  },
  hapticTextWrap: {
    flex: 1,
    paddingRight: spacing.sm,
  },
  hapticLabel: {
    ...typography.bodyMedium,
    color: colors.textPrimary,
  },
  hapticSub: {
    ...typography.caption,
    color: colors.textSecondary,
  },
});
